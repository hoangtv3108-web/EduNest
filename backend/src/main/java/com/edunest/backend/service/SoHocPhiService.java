package com.edunest.backend.service;

import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.util.ThoiGianVN;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SoHocPhiService {
    private final JdbcClient jdbc;
    private final KhoaLichHoc lock;
    private final NhatKyKiemToanService audit;
    private final ObjectMapper json;

    public SoHocPhiService(JdbcClient jdbc, KhoaLichHoc lock, NhatKyKiemToanService audit, ObjectMapper json) {
        this.jdbc = jdbc;
        this.lock = lock;
        this.audit = audit;
        this.json = json;
    }

    public record Ky(LocalDate thang, LocalDate hanDong, boolean daKhoa) {}
    public record MoKy(LocalDate thang, LocalDate hanDong) {}
    public record PhatHanh(LocalDate thang, UUID lopId) {}
    public record ButToan(UUID requestId, String loai, BigDecimal soTien, LocalDate ngay, String phuongThuc,
                         String lyDo, UUID giaoDichGoc, UUID buoiGocId, BigDecimal giamKem) {}
    public record ChungTu(UUID id, String maChungTu, String loai, BigDecimal soTien, LocalDate ngayGiaoDich,
                         String phuongThuc, String lyDo, UUID giaoDichGoc, UUID buoiGocId, BigDecimal conHoan) {}
    public record HoaDon(UUID id, String tenHocVien, String tenLop, String kyHocPhi, LocalDate thangKyThu,
                        LocalDate hanDong, BigDecimal soTien, BigDecimal mienGiam, BigDecimal phaiThu,
                        BigDecimal daDong, BigDecimal conNo, int soBuoi, String thanhToan, boolean quaHan) {}
    public record DieuChinhBuoi(UUID id, LocalDate ngayHoc, BigDecimal donGia) {}
    public record ChiTiet(HoaDon hoaDon, String trungTam, List<ChungTu> chungTu, List<DieuChinhBuoi> buoiCanDieuChinh) {}
    private record Lop(UUID id, BigDecimal hocPhiMoiBuoi) {}
    private record GhiDanh(UUID id, LocalDate ngayBatDau, String trangThai) {}
    private record DaGhi(UUID hoaDonId, boolean giong) {}

    private static final String INVOICES = """
            SELECT b.id,h.ho_ten AS ten_hoc_vien,l.ten_lop,b.ky_hoc_phi,b.thang_ky_thu,b.han_dong,
                   b.so_tien,b.mien_giam,b.phai_thu,b.da_dong,b.con_no,b.so_buoi,
                   CASE WHEN b.trang_thai NOT IN ('CHUA_THANH_TOAN','DA_THANH_TOAN') OR b.con_no<0
                             OR (b.thang_ky_thu IS NULL AND lower(btrim(b.ky_hoc_phi))
                                 !~ '^([0-9]{4}-(0?[1-9]|1[0-2])|(tháng )?(0?[1-9]|1[0-2])/[0-9]{4})$')
                             THEN 'CAN_DOI_CHIEU'
                        WHEN b.con_no<=0 THEN 'DA_THANH_TOAN' WHEN b.da_dong>0 THEN 'MOT_PHAN'
                        ELSE 'CHUA_THANH_TOAN' END AS thanh_toan,
                   (b.con_no>0 AND b.han_dong < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) AS qua_han
            FROM hoa_don_so_du b
            JOIN ghi_danh g ON (g.tenant_id,g.id)=(b.tenant_id,b.ghi_danh_id)
            JOIN hoc_vien h ON (h.tenant_id,h.id)=(g.tenant_id,g.hoc_vien_id)
            JOIN lop l ON (l.tenant_id,l.id)=(g.tenant_id,g.lop_id)
            """;
    private static final String DOCS = """
            SELECT g.id,g.ma_chung_tu,g.loai,g.so_tien,g.ngay_giao_dich,g.phuong_thuc,g.ly_do,g.giao_dich_goc,g.buoi_goc_id,
                   CASE WHEN g.loai='THU' THEN g.so_tien-coalesce((
                       SELECT sum(r.so_tien) FROM giao_dich_hoc_phi r
                       WHERE r.tenant_id=g.tenant_id AND r.giao_dich_goc=g.id AND r.loai='HOAN'),0) ELSE 0 END AS con_hoan
            FROM giao_dich_hoc_phi g
            """;

    @Transactional(readOnly = true)
    public List<Ky> cacKy() {
        return jdbc.sql("SELECT thang,han_dong,khoa_luc IS NOT NULL AS da_khoa FROM ky_thu ORDER BY thang DESC")
                .query(Ky.class).list();
    }

    @Transactional
    public Ky mo(MoKy body) {
        LocalDate thang = month(body.thang());
        if (body.hanDong() == null || body.hanDong().isBefore(thang)) throw bad("Hạn đóng phải từ ngày bắt đầu kỳ.");
        lock.khoaTrungTam();
        int added = jdbc.sql("""
                INSERT INTO ky_thu(tenant_id,thang,han_dong) VALUES(app_tenant_id(),:month,:due)
                ON CONFLICT DO NOTHING
                """).param("month", thang).param("due", body.hanDong()).update();
        Ky saved = period(thang);
        if (!saved.hanDong().equals(body.hanDong())) throw conflict("Kỳ này đã có hạn đóng khác.");
        if (added != 0) audit.ghi("MO_KY_THU", "KY_THU", null, null, saved);
        return saved;
    }

    @Transactional
    public Ky khoa(LocalDate thang) {
        month(thang);
        lock.khoaTrungTam();
        Ky prior = period(thang);
        if (prior.daKhoa()) return prior;
        if (ThoiGianVN.homNay().isBefore(thang.plusMonths(1))) throw conflict("Chỉ khóa sau khi tháng kết thúc.");
        jdbc.sql("""
                UPDATE ky_thu SET khoa_luc=now(), chot_so=(
                    SELECT jsonb_build_object(
                       'hoaDon',coalesce((SELECT jsonb_agg(to_jsonb(b) ORDER BY b.id) FROM hoa_don_so_du b
                           WHERE b.thang_ky_thu=:month OR (b.thang_ky_thu IS NULL
                             AND date_trunc('month',b.han_dong)::date=:month)), '[]'::jsonb),
                       'dongTien',coalesce((SELECT jsonb_agg(to_jsonb(g)-'yeu_cau' ORDER BY g.ngay_giao_dich,g.id)
                           FROM giao_dich_hoc_phi g WHERE g.thang_ghi_so=:month), '[]'::jsonb)))
                WHERE thang=:month AND khoa_luc IS NULL
                """).param("month",thang).update();
        Ky saved = period(thang);
        audit.ghi("KHOA_SO_HOC_PHI", "KY_THU", null, prior, saved);
        return saved;
    }

    @Transactional(readOnly = true)
    public com.fasterxml.jackson.databind.JsonNode soThang(LocalDate thang) {
        month(thang);
        String raw = jdbc.sql("""
                SELECT coalesce(chot_so, jsonb_build_object(
                    'hoaDon',coalesce((SELECT jsonb_agg(to_jsonb(b) ORDER BY b.id) FROM hoa_don_so_du b
                        WHERE b.thang_ky_thu=k.thang OR (b.thang_ky_thu IS NULL
                          AND date_trunc('month',b.han_dong)::date=k.thang)), '[]'::jsonb),
                    'dongTien',coalesce((SELECT jsonb_agg(to_jsonb(g)-'yeu_cau' ORDER BY g.ngay_giao_dich,g.id)
                        FROM giao_dich_hoc_phi g WHERE g.thang_ghi_so=k.thang), '[]'::jsonb)))::text
                FROM ky_thu k WHERE thang=:month
                """).param("month", thang).query(String.class).optional().orElseThrow(SoHocPhiService::missing);
        try { return json.readTree(raw); }
        catch (com.fasterxml.jackson.core.JsonProcessingException failure) { throw new IllegalStateException("Không đọc được sổ kỳ.", failure); }
    }

    @Transactional
    public List<HoaDon> phatHanh(PhatHanh body) {
        LocalDate thang = month(body.thang());
        lock.khoaTrungTam();
        Ky ky = open(thang);
        Lop lop = jdbc.sql("SELECT id,hoc_phi_moi_buoi FROM lop WHERE id=:id")
                .param("id", body.lopId()).query(Lop.class).optional().orElseThrow(SoHocPhiService::missing);
        var enrollments = jdbc.sql("SELECT id,ngay_bat_dau,trang_thai FROM ghi_danh WHERE lop_id=:lop AND ngay_bat_dau<:end")
                .param("lop", lop.id()).param("end", thang.plusMonths(1)).query(GhiDanh.class).list();
        for (GhiDanh enrollment : enrollments) {
            if (daCoHoaDon(thang, enrollment.id())) continue;
            var sessions = jdbc.sql("""
                    SELECT b.id FROM buoi_hoc b
                    WHERE b.lop_id=:lop AND b.buoi_goc_id IS NULL
                      AND b.ngay_hoc>=greatest(:month,:start) AND b.ngay_hoc<:end
                      AND (b.trang_thai='ACTIVE' OR (b.trang_thai='CANCELLED' AND EXISTS (
                           SELECT 1 FROM buoi_hoc m WHERE m.tenant_id=b.tenant_id AND m.buoi_goc_id=b.id
                             AND m.trang_thai='ACTIVE')))
                      AND coalesce((SELECT m.trang_thai FROM moc_ghi_danh m
                          WHERE m.ghi_danh_id=:enroll AND m.hieu_luc<=b.ngay_hoc ORDER BY hieu_luc DESC LIMIT 1),
                          CASE WHEN :active OR EXISTS (SELECT 1 FROM moc_ghi_danh m WHERE m.ghi_danh_id=:enroll)
                               THEN 'DANG_HOC' ELSE 'CAN_DOI_CHIEU' END)='DANG_HOC'
                    ORDER BY b.ngay_hoc,b.id
                    """).param("lop", lop.id()).param("month", thang).param("start", enrollment.ngayBatDau())
                    .param("end", thang.plusMonths(1)).param("enroll", enrollment.id())
                    .param("active", enrollment.trangThai().equals("DANG_HOC")).query(UUID.class).list();
            if (sessions.isEmpty()) continue;
            BigDecimal fee = lop.hocPhiMoiBuoi().setScale(0, java.math.RoundingMode.HALF_UP);
            BigDecimal total = fee.multiply(BigDecimal.valueOf(sessions.size()));
            if (total.compareTo(new BigDecimal("9999999999")) > 0) throw bad("Số tiền vượt giới hạn hóa đơn.");
            UUID id = UUID.randomUUID();
            jdbc.sql("""
                    INSERT INTO hoa_don_hoc_phi(id,tenant_id,ghi_danh_id,ky_hoc_phi,thang_ky_thu,han_dong,so_buoi,so_tien)
                    VALUES(:id,app_tenant_id(),:enroll,:label,:month,:due,:count,:total)
                    """).param("id", id).param("enroll", enrollment.id()).param("label", YearMonth.from(thang).toString())
                    .param("month", thang).param("due", ky.hanDong()).param("count", sessions.size()).param("total", total).update();
            jdbc.sql("""
                    INSERT INTO hoc_phi_buoi(tenant_id,hoa_don_id,buoi_goc_id,don_gia)
                    SELECT app_tenant_id(),:invoice,b.id,:fee FROM buoi_hoc b WHERE b.id IN (:ids)
                    """).param("invoice",id).param("ids",sessions).param("fee",fee).update();
            audit.ghi("PHAT_HANH_HOA_DON", "HOA_DON", id, null, invoice(id, null));
        }
        return jdbc.sql(INVOICES + " WHERE g.lop_id=:lop AND b.thang_ky_thu=:month ORDER BY h.ho_ten,b.id")
                .param("lop", lop.id()).param("month", thang).query(HoaDon.class).list();
    }

    private boolean daCoHoaDon(LocalDate thang, UUID enroll) {
        if (jdbc.sql("""
                SELECT EXISTS(SELECT 1 FROM hoa_don_hoc_phi WHERE ghi_danh_id=:enroll
                    AND thang_ky_thu IS NULL AND date_trunc('month',han_dong)::date=:month
                    AND lower(btrim(ky_hoc_phi)) !~ '^([0-9]{4}-[0-9]{1,2}|(tháng )?[0-9]{1,2}/[0-9]{4})$')
                """).param("enroll",enroll).param("month",thang).query(Boolean.class).single()) {
            throw conflict("Ghi danh có hóa đơn cũ chưa rõ kỳ. Cần đối chiếu trước khi phát hành.");
        }
        var count = jdbc.sql("""
                SELECT count(*) FROM hoa_don_hoc_phi
                WHERE ghi_danh_id=:enroll AND (thang_ky_thu=:month OR (thang_ky_thu IS NULL AND (
                     lower(btrim(ky_hoc_phi)) IN (:yearMonth,:yearMonthShort,:numeric,:short,:vn,:vnLong))))
                """).param("enroll",enroll).param("month",thang).param("yearMonth",YearMonth.from(thang).toString())
                .param("yearMonthShort",thang.getYear()+"-"+thang.getMonthValue())
                .param("numeric",String.format("%02d/%d",thang.getMonthValue(),thang.getYear()))
                .param("short",thang.getMonthValue()+"/"+thang.getYear())
                .param("vn","tháng "+thang.getMonthValue()+"/"+thang.getYear())
                .param("vnLong","tháng "+String.format("%02d/%d",thang.getMonthValue(),thang.getYear())).query(Long.class).single();
        if (count>1) throw conflict("Ghi danh có nhiều hóa đơn cùng kỳ. Cần đối chiếu trước khi phát hành.");
        return count>0;
    }

    @Transactional(readOnly = true)
    public List<HoaDon> danhSach() {
        return jdbc.sql(INVOICES + " ORDER BY b.han_dong DESC,h.ho_ten,b.id").query(HoaDon.class).list();
    }

    @Transactional(readOnly = true)
    public ChiTiet chiTiet(UUID id, String parent) {
        HoaDon invoice = invoice(id, parent);
        var rows = jdbc.sql(DOCS + " WHERE g.hoa_don_id=:id ORDER BY g.ngay_giao_dich DESC,g.ghi_nhan_luc DESC,g.id")
                .param("id", id).query(ChungTu.class).list();
        if (parent != null) rows = rows.stream().map(r -> new ChungTu(r.id(),r.maChungTu(),r.loai(),r.soTien(),
                r.ngayGiaoDich(),r.phuongThuc(),null,r.giaoDichGoc(),null,r.conHoan())).toList();
        String center = jdbc.sql("SELECT ten_trung_tam FROM tenant WHERE id=app_tenant_id()").query(String.class).single();
        return new ChiTiet(invoice, center, rows, parent == null ? dieuChinh(id) : List.of());
    }

    @Transactional
    public ChungTu ghi(UUID id, ButToan req) {
        if (req.requestId()==null || req.loai()==null || req.ngay()==null || req.ngay().isAfter(ThoiGianVN.homNay()))
            throw bad("Cần mã yêu cầu, loại giao dịch và ngày hợp lệ.");
        if (!List.of("THU","HOAN","GIAM").contains(req.loai())) throw bad("Loại giao dịch không hợp lệ.");
        BigDecimal amount = money(req.soTien());
        BigDecimal paired = req.giamKem()==null ? BigDecimal.ZERO : money(req.giamKem());
        String reason = req.lyDo()==null ? "" : req.lyDo().strip();
        if (reason.length()>300 || ((!req.loai().equals("THU") || req.ngay().isBefore(ThoiGianVN.homNay())) && reason.isEmpty()))
            throw bad("Nhập lý do cho thao tác hoặc ngày ghi nhận trong quá khứ.");
        if (req.loai().equals("GIAM") ? req.phuongThuc()!=null : !("TIEN_MAT".equals(req.phuongThuc()) || "CHUYEN_KHOAN".equals(req.phuongThuc())))
            throw bad("Phương thức không hợp lệ.");
        if (req.loai().equals("HOAN") != (req.giaoDichGoc()!=null) || (paired.signum()>0 && !req.loai().equals("HOAN"))
                || (req.buoiGocId()!=null && req.loai().equals("THU"))) throw bad("Liên kết giao dịch không hợp lệ.");
        String payload = encode(req);
        lock.khoaTrungTam();
        jdbc.sql("SELECT id FROM hoa_don_hoc_phi WHERE id=:id FOR UPDATE").param("id",id).query(UUID.class)
                .optional().orElseThrow(SoHocPhiService::missing);
        var prior = jdbc.sql("SELECT hoa_don_id,yeu_cau=CAST(:payload AS jsonb) AS giong FROM giao_dich_hoc_phi WHERE id=:id")
                .param("id",req.requestId()).param("payload",payload).query(DaGhi.class).optional();
        if (prior.isPresent()) {
            if (!prior.get().hoaDonId().equals(id) || !prior.get().giong()) throw conflict("Mã yêu cầu đã được dùng.");
            return chungTu(id,req.requestId());
        }
        HoaDon before = invoice(id,null);
        LocalDate cashMonth = req.ngay().withDayOfMonth(1);
        open(cashMonth);
        if (before.thanhToan().equals("CAN_DOI_CHIEU") || before.conNo().signum()<0 || before.soTien().signum()<0)
            throw conflict("Hóa đơn cần đối chiếu.");
        if (req.loai().equals("THU") && amount.compareTo(before.conNo())>0) throw conflict("Số tiền thu vượt dư nợ.");
        if (req.loai().equals("HOAN")) {
            ChungTu origin = chungTu(id,req.giaoDichGoc());
            if (!origin.loai().equals("THU") || amount.compareTo(origin.conHoan())>0 || req.ngay().isBefore(origin.ngayGiaoDich()))
                throw conflict("Số tiền hoặc ngày hoàn không hợp lệ với phiếu thu gốc.");
        }
        BigDecimal reduction = req.loai().equals("GIAM") ? amount : paired;
        BigDecimal maximum = before.conNo().add(req.loai().equals("HOAN") ? amount : BigDecimal.ZERO);
        if (reduction.compareTo(maximum)>0) throw conflict("Mức giảm vượt dư nợ. Ghi nhận khoản hoàn phù hợp.");
        if (req.buoiGocId()!=null && (reduction.signum()==0 || dieuChinh(id).stream().noneMatch(b ->
                b.id().equals(req.buoiGocId()) && b.donGia().compareTo(reduction)==0)))
            throw conflict("Buổi hủy phải chưa có học bù hoặc điều chỉnh và số tiền phải khớp mức đã lập.");
        insert(id,req.requestId(),req.loai(),amount,req.ngay(),req.phuongThuc(),reason,req.giaoDichGoc(),
                req.loai().equals("GIAM") ? req.buoiGocId() : null,payload);
        if (paired.signum()>0)
            insert(id,UUID.randomUUID(),"GIAM",paired,req.ngay(),null,reason,null,req.buoiGocId(),payload);
        return chungTu(id,req.requestId());
    }

    private List<DieuChinhBuoi> dieuChinh(UUID id) {
        return jdbc.sql("""
                SELECT b.id,b.ngay_hoc,p.don_gia FROM hoc_phi_buoi p
                JOIN buoi_hoc b ON (b.tenant_id,b.id)=(p.tenant_id,p.buoi_goc_id)
                WHERE p.hoa_don_id=:id AND p.don_gia>0 AND b.trang_thai='CANCELLED'
                  AND NOT EXISTS (SELECT 1 FROM buoi_hoc m WHERE m.tenant_id=b.tenant_id
                      AND m.buoi_goc_id=b.id AND m.trang_thai='ACTIVE')
                  AND NOT EXISTS (SELECT 1 FROM giao_dich_hoc_phi g WHERE g.tenant_id=p.tenant_id
                      AND g.hoa_don_id=p.hoa_don_id AND g.buoi_goc_id=p.buoi_goc_id)
                ORDER BY b.ngay_hoc,b.id
                """).param("id",id).query(DieuChinhBuoi.class).list();
    }

    private void insert(UUID invoice, UUID id, String type, BigDecimal amount, LocalDate date, String method,
                        String reason, UUID origin, UUID source, String payload) {
        String code = type + "-" + date.getYear() + "-" + id.toString().replace("-", "").toUpperCase(java.util.Locale.ROOT);
        jdbc.sql("""
                INSERT INTO giao_dich_hoc_phi (tenant_id,id,hoa_don_id,thang_ghi_so,loai,ma_chung_tu,so_tien,ngay_giao_dich,
                                             phuong_thuc,ly_do,giao_dich_goc,buoi_goc_id,yeu_cau)
                VALUES(app_tenant_id(),:id,:invoice,:month,:type,:code,:amount,:date,:method,:reason,:origin,:source,CAST(:payload AS jsonb))
                """).param("id",id).param("invoice",invoice).param("month",date.withDayOfMonth(1)).param("type",type)
                .param("code",code).param("amount",amount).param("date",date).param("method",method)
                .param("reason",reason).param("origin",origin).param("source",source).param("payload",payload).update();
        audit.ghi("HOC_PHI_" + type, "GIAO_DICH_HOC_PHI", id, null,
                Map.of("hoaDonId",invoice,"chungTu",chungTu(invoice,id)));
    }

    private ChungTu chungTu(UUID invoice, UUID id) {
        return jdbc.sql(DOCS+" WHERE g.id=:id AND g.hoa_don_id=:invoice").param("invoice",invoice).param("id",id)
                .query(ChungTu.class).optional().orElseThrow(SoHocPhiService::missing);
    }

    private HoaDon invoice(UUID id, String parent) {
        return jdbc.sql(INVOICES + """
                WHERE b.id=:id AND (CAST(:parent AS text) IS NULL OR EXISTS (
                    SELECT 1 FROM phu_huynh p JOIN tai_khoan a ON (a.tenant_id,a.id)=(p.tenant_id,p.tai_khoan_id)
                    WHERE (p.tenant_id,p.id)=(h.tenant_id,h.phu_huynh_id) AND a.keycloak_sub=:parent AND a.vai_tro='PARENT'))
                """).param("id",id).param("parent",parent).query(HoaDon.class).optional().orElseThrow(SoHocPhiService::missing);
    }

    private Ky period(LocalDate month) {
        return jdbc.sql("SELECT thang,han_dong,khoa_luc IS NOT NULL AS da_khoa FROM ky_thu WHERE thang=:month")
                .param("month",month).query(Ky.class).optional().orElseThrow(SoHocPhiService::missing);
    }

    private Ky open(LocalDate month) {
        Ky period = period(month);
        if (period.daKhoa()) throw conflict("Kỳ ghi sổ đã khóa.");
        return period;
    }

    private static LocalDate month(LocalDate date) {
        if (date==null || date.getDayOfMonth()!=1) throw bad("Kỳ thu phải là ngày đầu tháng.");
        return date;
    }

    private static BigDecimal money(BigDecimal amount) {
        if (amount==null || amount.signum()<=0 || amount.stripTrailingZeros().scale()>0
                || amount.compareTo(new BigDecimal("9999999999"))>0) throw bad("Nhập số tiền nguyên VNĐ hợp lệ.");
        return amount;
    }

    private String encode(Object obj) {
        try { return json.writeValueAsString(obj); }
        catch (com.fasterxml.jackson.core.JsonProcessingException failure) { throw new IllegalStateException("Không lưu được giao dịch.",failure); }
    }

    private static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST,message); }
    private static ResponseStatusException conflict(String message) { return new ResponseStatusException(HttpStatus.CONFLICT,message); }
    private static ResponseStatusException missing() { return new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy dữ liệu học phí trong trung tâm."); }
}

