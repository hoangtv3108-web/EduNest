package com.edunest.backend.service;

import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.util.ThoiGianVN;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LichSignatureService {
    private static final String SESSION = """
            SELECT b.id, b.lop_id, l.ten_lop, l.giao_vien_id, a.ho_ten AS ten_giao_vien,
                   b.ngay_hoc, b.gio_bat_dau, b.gio_ket_thuc, b.trang_thai, b.phien_lich,
                   b.ly_do_huy, b.buoi_goc_id, r.nhom_id AS quy_tac_id,
                   (SELECT m.id FROM buoi_hoc m WHERE m.tenant_id=b.tenant_id AND m.buoi_goc_id=b.id
                      AND m.trang_thai='ACTIVE') AS buoi_bu_id,
                   EXISTS (SELECT 1 FROM diem_danh d WHERE d.tenant_id=b.tenant_id AND d.buoi_hoc_id=b.id) AS da_diem_danh
              FROM buoi_hoc b
              JOIN lop l ON l.id=b.lop_id AND l.tenant_id=b.tenant_id
              LEFT JOIN tai_khoan a ON a.id=l.giao_vien_id AND a.tenant_id=l.tenant_id
              LEFT JOIN lich_co_dinh r ON r.id=b.lich_co_dinh_id AND r.tenant_id=b.tenant_id
            """;
    private static final String HISTORY = """
            EXISTS (SELECT 1 FROM diem_danh d WHERE d.tenant_id=b.tenant_id AND d.buoi_hoc_id=b.id)
            OR EXISTS (
                SELECT 1 FROM ghi_danh g
                JOIN hoa_don_hoc_phi h ON h.tenant_id=g.tenant_id AND h.ghi_danh_id=g.id
                WHERE g.tenant_id=b.tenant_id AND g.lop_id=b.lop_id
                  AND h.thang_ky_thu IS NULL
                  AND (btrim(h.ky_hoc_phi) = to_char(b.ngay_hoc, 'YYYY-MM')
                    OR btrim(h.ky_hoc_phi) = to_char(b.ngay_hoc, 'MM/YYYY')
                    OR btrim(h.ky_hoc_phi) = to_char(b.ngay_hoc, 'FMMM/YYYY')
                    OR lower(btrim(h.ky_hoc_phi)) IN ('tháng ' || to_char(b.ngay_hoc, 'FMMM/YYYY'),
                                                       'tháng ' || to_char(b.ngay_hoc, 'MM/YYYY'))
                    OR (lower(btrim(h.ky_hoc_phi)) !~ '^([0-9]{4}-[0-9]{1,2}|(tháng )?[0-9]{1,2}/[0-9]{4})$'
                        AND date_trunc('month', b.ngay_hoc) = date_trunc('month', h.han_dong))))
            """;
    private static final String ISSUED = """
            EXISTS (SELECT 1 FROM hoc_phi_buoi p WHERE p.tenant_id=b.tenant_id AND p.buoi_goc_id=coalesce(b.buoi_goc_id,b.id))
            """;
    private final JdbcClient jdbc;
    private final ObjectMapper json;
    private final KhoaLichHoc lock;
    private final NhatKyKiemToanService audit;

    public LichSignatureService(JdbcClient jdbc, ObjectMapper json, KhoaLichHoc lock, NhatKyKiemToanService audit) {
        this.jdbc = jdbc;
        this.json = json;
        this.lock = lock;
        this.audit = audit;
    }

    public record Slot(int thu, LocalTime batDau, LocalTime ketThuc) {}
    public record Pattern(UUID lopId, LocalDate tuNgay, LocalDate denNgay, List<Slot> lichTuan) {}
    public record Occurrence(LocalDate ngay, LocalTime batDau, LocalTime ketThuc,
                             String trangThai, UUID buoiTrungId, String lopTrung) {}
    public record Preview(List<Occurrence> buoi, List<UUID> seThay, List<UUID> baoToan) {
        public boolean coXungDot() {
            return buoi.stream().anyMatch(item -> !item.trangThai().equals("READY"));
        }
    }
    public record Commit(UUID requestId, Integer phien, Pattern lich, Preview xemTruoc, boolean boQua) {}
    public record Result(UUID quyTacId, int phien, int daTao, int boQua, int daThay) {}
    public record Rule(UUID id, UUID lopId, int phien, LocalDate tuNgay, LocalDate denNgay, List<Slot> lichTuan) {}
    public record Session(UUID id, UUID lopId, String tenLop, UUID giaoVienId, String tenGiaoVien,
                          LocalDate ngayHoc, LocalTime gioBatDau, LocalTime gioKetThuc, String trangThai,
                          int phienLich, String lyDoHuy, UUID buoiGocId, UUID quyTacId, UUID buoiBuId,
                          boolean daDiemDanh) {}
    public record Change(Integer phien, LocalDate ngay, LocalTime batDau, LocalTime ketThuc) {}
    public record Cancel(Integer phien, String lyDo) {}
    private record ClassInfo(UUID id, UUID giaoVienId, String trangThai) {}
    private record Receipt(UUID nhomId, Commit request, Result result) {}

    public static final class PreviewChanged extends RuntimeException {
        private final Preview preview;
        public PreviewChanged(Preview preview) {
            super("Lịch đã thay đổi hoặc còn xung đột. Hãy kiểm tra bản xem trước mới.");
            this.preview = preview;
        }
        public Preview preview() { return preview; }
    }

    @Transactional(readOnly = true)
    public List<Session> calendar(LocalDate from, LocalDate to) {
        validateRange(from, to, 3);
        return jdbc.sql(SESSION + """
                WHERE b.ngay_hoc BETWEEN :from AND :to AND b.trang_thai <> 'REPLACED'
                ORDER BY b.ngay_hoc, b.gio_bat_dau, b.id
                """).param("from", from).param("to", to).query(Session.class).list();
    }

    @Transactional(readOnly = true)
    public List<Session> backlog(LocalDate from, LocalDate to, boolean includeScheduled) {
        validateRange(from, to, 12);
        return jdbc.sql(SESSION + """
                WHERE b.trang_thai='CANCELLED' AND b.buoi_goc_id IS NULL
                  AND b.ngay_hoc BETWEEN :from AND :to
                  AND (:includeScheduled OR NOT EXISTS (
                      SELECT 1 FROM buoi_hoc m WHERE m.tenant_id=b.tenant_id
                        AND m.buoi_goc_id=b.id AND m.trang_thai='ACTIVE'))
                ORDER BY b.ngay_hoc DESC,b.gio_bat_dau,b.id
                """).param("from", from).param("to", to).param("includeScheduled", includeScheduled)
                .query(Session.class).list();
    }

    @Transactional(readOnly = true)
    public Session detail(UUID id) {
        return jdbc.sql(SESSION + " WHERE b.id=:id AND b.trang_thai <> 'REPLACED'")
                .param("id", id).query(Session.class).optional().orElseThrow(LichSignatureService::notFound);
    }

    @Transactional(readOnly = true)
    public Rule rule(UUID id) {
        return jdbc.sql("""
                SELECT nhom_id, lop_id, phien, tu_ngay, den_ngay, lich_tuan::text
                FROM lich_co_dinh WHERE nhom_id=:id ORDER BY phien DESC LIMIT 1
                """).param("id", id).query((rs, n) -> new Rule(
                rs.getObject("nhom_id", UUID.class), rs.getObject("lop_id", UUID.class), rs.getInt("phien"),
                rs.getObject("tu_ngay", LocalDate.class), rs.getObject("den_ngay", LocalDate.class),
                readJson(rs.getString("lich_tuan"), new TypeReference<List<Slot>>() {})))
                .optional().orElseThrow(LichSignatureService::notFound);
    }

    @Transactional(readOnly = true)
    public Preview preview(UUID group, Pattern pattern) {
        Rule current = group == null ? null : rule(group);
        return calculate(current, pattern);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Result commit(UUID group, Commit request) {
        if (request.requestId() == null || request.xemTruoc() == null) {
            throw bad("Cần mã yêu cầu và bản xem trước.");
        }
        lock.khoaTrungTam();
        var receipt = jdbc.sql("SELECT nhom_id,bien_nhan::text FROM lich_co_dinh WHERE id=:id")
                .param("id", request.requestId())
                .query((rs, n) -> readJson(rs.getString(2), new TypeReference<Receipt>() {})).optional();
        if (receipt.isPresent()) {
            Receipt prior = receipt.get();
            if (!Objects.equals(prior.nhomId(), group) || !encode(prior.request()).equals(encode(request))) {
                throw conflict("Mã yêu cầu này đã được dùng cho một thay đổi khác.");
            }
            return prior.result();
        }
        Rule current = group == null ? null : rule(group);
        if (current != null && !Objects.equals(request.phien(), current.phien())) {
            throw conflict("Quy tắc đã được sửa. Hãy tải lại phiên bản hiện tại.");
        }
        Preview fresh = calculate(current, request.lich());
        if (!fresh.equals(request.xemTruoc()) || (fresh.coXungDot() && !request.boQua())) {
            throw new PreviewChanged(fresh);
        }
        var ready = fresh.buoi().stream().filter(o -> o.trangThai().equals("READY")).toList();
        if (ready.isEmpty()) throw conflict("Không có buổi hợp lệ để lưu.");
        UUID revision = request.requestId();
        UUID root = group == null ? revision : group;
        int version = current == null ? 1 : current.phien() + 1;
        Pattern p = request.lich();
        Result result = new Result(root, version, ready.size(), fresh.buoi().size() - ready.size(), fresh.seThay().size());
        jdbc.sql("""
                INSERT INTO lich_co_dinh (tenant_id,id,nhom_id,lop_id,phien,tu_ngay,den_ngay,lich_tuan,bien_nhan)
                VALUES (:tenant,:id,:root,:lop,:version,:from,:to,CAST(:slots AS jsonb),CAST(:receipt AS jsonb))
                """).param("tenant", TenantContext.get()).param("id", revision).param("root", root)
                .param("lop", p.lopId()).param("version", version).param("from", p.tuNgay()).param("to", p.denNgay())
                .param("slots", encode(p.lichTuan())).param("receipt", encode(new Receipt(group, request, result))).update();
        if (!fresh.seThay().isEmpty()) {
            jdbc.sql("UPDATE buoi_hoc SET trang_thai='REPLACED', phien_lich=phien_lich+1 WHERE id IN (:ids)")
                    .param("ids", fresh.seThay()).update();
        }
        for (Occurrence o : ready) {
            insert(p.lopId(), o.ngay(), o.batDau(), o.ketThuc(), revision, null);
        }
        audit.ghi(current == null ? "TAO_LICH_CO_DINH" : "SUA_LICH_CO_DINH", "LICH_CO_DINH", root, current,
                Map.of("lich", p, "ketQua", result, "xemTruoc", fresh));
        return result;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Session cancel(UUID id, Cancel request) {
        lock.khoaTrungTam();
        Session before = detail(id);
        requireEditable(before, request.phien(), true);
        String reason = request.lyDo() == null ? "" : request.lyDo().strip();
        if (reason.isEmpty() || reason.length() > 300) throw bad("Nhập lý do hủy từ 1 đến 300 ký tự.");
        jdbc.sql("""
                UPDATE buoi_hoc SET trang_thai='CANCELLED', phien_lich=phien_lich+1,
                   ly_do_huy=:reason,huy_luc=now(),huy_boi=:actor WHERE id=:id
                """).param("reason", reason).param("actor", NhatKyKiemToanService.nguoiHienTai().id())
                .param("id", id).update();
        Session after = detail(id);
        audit.ghi("HUY_BUOI_HOC", "BUOI_HOC", id, before, after);
        return after;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Session move(UUID id, Change change) {
        lock.khoaTrungTam();
        Session before = detail(id);
        requireEditable(before, change.phien(), false);
        validateChange(change);
        assertFree(before.lopId(), change, id);
        jdbc.sql("""
                UPDATE buoi_hoc SET ngay_hoc=:date,gio_bat_dau=:start,gio_ket_thuc=:end,
                  phien_lich=phien_lich+1,sua_rieng=true WHERE id=:id
                """).param("date", change.ngay()).param("start", change.batDau()).param("end", change.ketThuc())
                .param("id", id).update();
        Session after = detail(id);
        audit.ghi("SUA_BUOI_HOC", "BUOI_HOC", id, before, after);
        return after;
    }

    @Transactional(readOnly = true)
    public Occurrence previewMakeup(UUID id, Change change) {
        Session original = makeupSource(id, change);
        return slot(classInfo(original.lopId()), change.ngay(), change.batDau(), change.ketThuc(),
                daySessions(change.ngay(), change.ngay()), null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Session makeup(UUID id, Change change) {
        lock.khoaTrungTam();
        Session original = makeupSource(id, change);
        assertFree(original.lopId(), change, null);
        Session after = detail(insert(original.lopId(), change.ngay(), change.batDau(), change.ketThuc(), null, id));
        audit.ghi("XEP_HOC_BU", "BUOI_HOC", after.id(), original, after);
        return after;
    }

    private Session makeupSource(UUID id, Change change) {
        Session original = detail(id);
        if (!original.trangThai().equals("CANCELLED") || original.buoiGocId() != null || original.buoiBuId() != null) {
            throw conflict("Chỉ xếp bù cho buổi gốc đã hủy và chưa có buổi bù.");
        }
        if (!Objects.equals(change.phien(), original.phienLich())) throw conflict("Hãy tải lại buổi học.");
        if (jdbc.sql("SELECT EXISTS(SELECT 1 FROM giao_dich_hoc_phi WHERE buoi_goc_id=:id)")
                .param("id", id).query(Boolean.class).single()) {
            throw conflict("Buổi học đã được điều chỉnh học phí vì không xếp bù.");
        }
        validateChange(change);
        return original;
    }

    private Preview calculate(Rule current, Pattern p) {
        if (p == null || p.lopId() == null || p.lichTuan() == null || p.lichTuan().isEmpty()
                || p.lichTuan().size() > 7) throw bad("Chọn lớp và ít nhất một ngày học trong tuần.");
        validateRange(p.tuNgay(), p.denNgay(), 6);
        if (p.tuNgay().isBefore(now().toLocalDate())) throw bad("Ngày hiệu lực phải từ hôm nay.");
        if (current != null && !current.lopId().equals(p.lopId())) throw bad("Không thể đổi lớp của quy tắc.");
        ClassInfo lop = classInfo(p.lopId());
        Map<Integer, Slot> slots = new HashMap<>();
        for (Slot s : p.lichTuan()) {
            if (s == null || s.thu() < 1 || s.thu() > 7 || slots.putIfAbsent(s.thu(), s) != null) {
                throw bad("Mỗi thứ trong tuần chỉ nhận một khung giờ.");
            }
            validateTimes(s.batDau(), s.ketThuc());
        }
        Map<LocalDate, UUID> replace = new LinkedHashMap<>();
        List<UUID> preserve = new ArrayList<>();
        Map<LocalDate, UUID> protectedOccurrences = new HashMap<>();
        if (current != null) {
            jdbc.sql("""
                    SELECT b.id, b.ngay_lich_goc,
                        b.trang_thai='ACTIVE' AND NOT b.sua_rieng AND
                        (b.ngay_hoc+b.gio_bat_dau)>:now AND NOT (
                    """ + HISTORY + " OR " + ISSUED + """
                        ) AS eligible
                    FROM buoi_hoc b JOIN lich_co_dinh r ON r.tenant_id=b.tenant_id AND r.id=b.lich_co_dinh_id
                    WHERE r.nhom_id=:root AND b.ngay_lich_goc>=:from AND b.trang_thai<>'REPLACED'
                    ORDER BY b.ngay_lich_goc,b.id
                    """).param("root", current.id()).param("from", p.tuNgay()).param("now", now())
                    .query((rs, i) -> {
                        UUID id = rs.getObject("id", UUID.class);
                        LocalDate originalDate = rs.getObject("ngay_lich_goc", LocalDate.class);
                        if (rs.getBoolean("eligible")) replace.put(originalDate, id);
                        else {
                            preserve.add(id);
                            protectedOccurrences.put(originalDate, id);
                        }
                        return id;
                    }).list();
        }
        var replaced = new HashSet<>(replace.values());
        var live = daySessions(p.tuNgay(), p.denNgay()).stream().filter(s -> !replaced.contains(s.id())).toList();
        List<Occurrence> occurrences = new ArrayList<>();
        LocalDateTime now = now();
        for (LocalDate day = p.tuNgay(); !day.isAfter(p.denNgay()); day = day.plusDays(1)) {
            Slot s = slots.get(day.getDayOfWeek().getValue());
            if (s == null) continue;
            UUID protectedId = protectedOccurrences.get(day);
            if (protectedId != null || !day.atTime(s.batDau()).isAfter(now)) {
                occurrences.add(new Occurrence(day, s.batDau(), s.ketThuc(),
                        protectedId == null ? "PAST" : "PRESERVED", protectedId, null));
            } else {
                Occurrence candidate = slot(lop, day, s.batDau(), s.ketThuc(), live, null);
                occurrences.add(candidate);
                if (!candidate.trangThai().equals("READY") && replace.containsKey(day)) {
                    preserve.add(replace.remove(day));
                }
            }
        }
        if (occurrences.isEmpty()) throw bad("Không có ngày khớp lịch tuần trong khoảng đã chọn.");
        return new Preview(List.copyOf(occurrences), List.copyOf(replace.values()), List.copyOf(preserve));
    }

    private static Occurrence slot(ClassInfo lop, LocalDate day, LocalTime start, LocalTime end,
                                   List<Session> live, UUID except) {
        Session teacherConflict = null;
        for (Session existing : live) {
            if (existing.id().equals(except) || !existing.ngayHoc().equals(day)
                    || !start.isBefore(existing.gioKetThuc()) || !end.isAfter(existing.gioBatDau())) continue;
            if (existing.lopId().equals(lop.id())) {
                return new Occurrence(day, start, end, "CLASS", existing.id(), existing.tenLop());
            }
            if (teacherConflict == null && lop.giaoVienId() != null && lop.giaoVienId().equals(existing.giaoVienId())) {
                teacherConflict = existing;
            }
        }
        if (teacherConflict != null) {
            return new Occurrence(day, start, end, "TEACHER", teacherConflict.id(), teacherConflict.tenLop());
        }
        return new Occurrence(day, start, end, "READY", null, null);
    }

    private List<Session> daySessions(LocalDate from, LocalDate to) {
        return jdbc.sql("""
                SELECT b.id,b.lop_id,l.ten_lop,l.giao_vien_id,NULL::text AS ten_giao_vien,
                       b.ngay_hoc,b.gio_bat_dau,b.gio_ket_thuc,b.trang_thai,b.phien_lich,
                       NULL::text AS ly_do_huy,b.buoi_goc_id,NULL::uuid AS quy_tac_id,NULL::uuid AS buoi_bu_id,
                       false AS da_diem_danh
                FROM buoi_hoc b JOIN lop l ON l.id=b.lop_id AND l.tenant_id=b.tenant_id
                WHERE b.ngay_hoc BETWEEN :from AND :to AND b.trang_thai='ACTIVE'
                ORDER BY b.ngay_hoc,b.gio_bat_dau,b.id
                """).param("from", from).param("to", to).query(Session.class).list();
    }

    private ClassInfo classInfo(UUID id) {
        var lop = jdbc.sql("SELECT id,giao_vien_id,trang_thai FROM lop WHERE id=:id")
                .param("id", id).query(ClassInfo.class).optional().orElseThrow(LichSignatureService::notFound);
        if ("KET_THUC".equals(lop.trangThai())) throw conflict("Lớp đã kết thúc.");
        return lop;
    }

    private void assertFree(UUID lop, Change c, UUID except) {
        Occurrence check = slot(classInfo(lop), c.ngay(), c.batDau(), c.ketThuc(), daySessions(c.ngay(), c.ngay()), except);
        if (!check.trangThai().equals("READY")) throw new PreviewChanged(new Preview(List.of(check), List.of(), List.of()));
    }

    private UUID insert(UUID lop, LocalDate day, LocalTime start, LocalTime end, UUID rule, UUID original) {
        UUID id = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO buoi_hoc (id,tenant_id,lop_id,ngay_hoc,gio_bat_dau,gio_ket_thuc,
                                      lich_co_dinh_id,buoi_goc_id,ngay_lich_goc)
                VALUES (:id,:tenant,:lop,:date,:start,:end,:rule,:original,:originalDate)
                """).param("id", id).param("tenant", TenantContext.get()).param("lop", lop)
                .param("date", day).param("start", start).param("end", end).param("rule", rule)
                .param("original", original).param("originalDate", rule == null ? null : day).update();
        return id;
    }

    private void requireEditable(Session s, Integer version, boolean cancellation) {
        if (!s.trangThai().equals("ACTIVE") || !Objects.equals(version, s.phienLich())) {
            throw conflict("Buổi học đã thay đổi trạng thái hoặc phiên bản. Hãy tải lại lịch.");
        }
        if (!s.ngayHoc().atTime(s.gioBatDau()).isAfter(now())) throw conflict("Chỉ sửa hoặc hủy buổi tương lai.");
        if (jdbc.sql("SELECT (" + HISTORY + (cancellation ? "" : " OR " + ISSUED) + ") FROM buoi_hoc b WHERE b.id=:id")
                .param("id", s.id()).query(Boolean.class).single()) {
            throw conflict("Buổi học đã có điểm danh hoặc thuộc kỳ đã lập hóa đơn.");
        }
    }

    private static void validateChange(Change c) {
        validateTimes(c.batDau(), c.ketThuc());
        if (c.ngay() == null || !c.ngay().atTime(c.batDau()).isAfter(now())
                || c.ngay().isAfter(now().toLocalDate().plusMonths(6))) {
            throw bad("Chọn thời điểm tương lai trong vòng 6 tháng.");
        }
    }

    private static void validateTimes(LocalTime start, LocalTime end) {
        if (start == null || end == null || !end.isAfter(start) || start.getNano() != 0 || end.getNano() != 0) {
            throw bad("Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.");
        }
    }

    private static void validateRange(LocalDate from, LocalDate to, int months) {
        if (from == null || to == null || to.isBefore(from) || to.isAfter(from.plusMonths(months))) {
            throw bad("Khoảng ngày không hợp lệ hoặc dài quá " + months + " tháng.");
        }
    }

    private static LocalDateTime now() {
        return LocalDateTime.now(ThoiGianVN.MUI_GIO);
    }

    private String encode(Object data) {
        try { return json.writeValueAsString(data); }
        catch (JsonProcessingException e) { throw new IllegalStateException("Không lưu được dữ liệu lịch.", e); }
    }

    private <T> T readJson(String data, TypeReference<T> type) {
        try { return json.readValue(data, type); }
        catch (JsonProcessingException e) { throw new IllegalStateException("Không đọc được dữ liệu lịch.", e); }
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lớp, buổi học hoặc quy tắc.");
    }
}

