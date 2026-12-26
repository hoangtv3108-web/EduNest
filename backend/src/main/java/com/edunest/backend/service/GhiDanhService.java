package com.edunest.backend.service;

import com.edunest.backend.dto.GhiDanhRequest;
import com.edunest.backend.dto.GhiDanhResponse;
import com.edunest.backend.entity.GhiDanh;
import com.edunest.backend.entity.HocVien;
import com.edunest.backend.entity.Lop;
import com.edunest.backend.entity.PhuHuynh;
import com.edunest.backend.repository.DiemDanhRepository;
import com.edunest.backend.repository.GhiDanhRepository;
import com.edunest.backend.repository.HocVienRepository;
import com.edunest.backend.repository.HoaDonHocPhiRepository;
import com.edunest.backend.repository.LopRepository;
import com.edunest.backend.repository.PhuHuynhRepository;
import com.edunest.backend.tenant.TenantContext;
import org.springframework.stereotype.Service;
import com.edunest.backend.util.ThoiGianVN;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import com.edunest.backend.audit.NhatKyKiemToanService;

@Service
public class GhiDanhService {

    private final GhiDanhRepository ghiDanhRepository;
    private final LopRepository lopRepository;
    private final HocVienRepository hocVienRepository;
    private final PhuHuynhRepository phuHuynhRepository;
    private final HoaDonHocPhiRepository hoaDonHocPhiRepository;
    private final DiemDanhRepository diemDanhRepository;
    private final JdbcClient jdbc;
    private final KhoaLichHoc khoaLich;
    private final NhatKyKiemToanService audit;

    public GhiDanhService(GhiDanhRepository ghiDanhRepository,
            LopRepository lopRepository,
            HocVienRepository hocVienRepository,
            PhuHuynhRepository phuHuynhRepository,
            HoaDonHocPhiRepository hoaDonHocPhiRepository, DiemDanhRepository diemDanhRepository,
            JdbcClient jdbc, KhoaLichHoc khoaLich, NhatKyKiemToanService audit) {
        this.ghiDanhRepository = ghiDanhRepository;
        this.lopRepository = lopRepository;
        this.hocVienRepository = hocVienRepository;
        this.phuHuynhRepository = phuHuynhRepository;
        this.hoaDonHocPhiRepository = hoaDonHocPhiRepository;
        this.diemDanhRepository = diemDanhRepository;
        this.jdbc = jdbc;
        this.khoaLich = khoaLich;
        this.audit = audit;
    }

    /**
     * Thêm một hoặc nhiều học viên vào lớp học.
     * RÀNG BUỘC NGHIỆP VỤ BẮT BUỘC:
     * 1. Lớp học phải đang ở trạng thái 'DANG_MO'.
     * 2. Học viên không được trùng trong cùng một lớp.
     * 3. CHẶN CHÉO LỚP: Nếu học viên đang có trạng thái 'DANG_HOC' ở bất kỳ lớp nào
     * khác,
     * Backend bắt buộc từ chối và ném lỗi Conflict (409) rõ ràng.
     */
    @Transactional
    public List<GhiDanhResponse> ghiDanh(GhiDanhRequest req) {
        khoaLich.khoaTrungTam();
        UUID tenantId = TenantContext.get();
        if (tenantId == null) {
            throw new IllegalStateException("Không xác định được tenant_id của phiên làm việc");
        }

        Lop lop = lopRepository.findByIdForUpdate(req.getLopId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học với ID: " + req.getLopId()));

        if (!"DANG_MO".equalsIgnoreCase(lop.getTrangThai())) {
            throw new IllegalArgumentException(
                    "Lớp học '" + lop.getTenLop() + "' hiện không ở trạng thái mở để ghi danh.");
        }

        LocalDate ngayBatDau = req.getNgayBatDau() != null ? req.getNgayBatDau() : ThoiGianVN.homNay();
        if (new HashSet<>(req.getHocVienIds()).size() != req.getHocVienIds().size()) {
            throw new IllegalArgumentException("Danh sách ghi danh có học viên bị lặp");
        }
        List<GhiDanh> toSave = new ArrayList<>();

        for (UUID hocVienId : req.getHocVienIds().stream().sorted().toList()) {
            HocVien hv = hocVienRepository.findByIdForUpdate(hocVienId)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy học viên với ID: " + hocVienId));
            if (hv.isLuuTru()) throw new IllegalStateException("Hãy khôi phục hồ sơ học viên trước khi ghi danh.");

            // 1. Kiểm tra trùng trong cùng lớp
            boolean daCoTrongLop = ghiDanhRepository.existsByLopIdAndHocVienId(req.getLopId(), hocVienId);
            if (daCoTrongLop) {
                throw new IllegalStateException("Học viên '" + hv.getHoTen() + "' đã có hồ sơ ghi danh tại lớp này. Hãy dùng hồ sơ ghi danh hiện có.");
            }

            // 2. Chặn chéo lớp: Kiểm tra học viên có đang học lớp nào khác trong toàn trung
            // tâm không
            Optional<GhiDanh> dangHocLopKhac = ghiDanhRepository.findByHocVienIdAndTrangThai(hocVienId, "DANG_HOC");
            if (dangHocLopKhac.isPresent()) {
                GhiDanh gdCu = dangHocLopKhac.get();
                Lop lopCu = lopRepository.findById(gdCu.getLopId()).orElse(null);
                String tenLopCu = lopCu != null ? lopCu.getTenLop() : gdCu.getLopId().toString();

                throw new IllegalStateException("Học viên '" + hv.getHoTen()
                        + "' hiện đang theo học tại lớp '" + tenLopCu + "'. "
                        + "Theo quy định hệ thống, học viên chỉ được ghi danh ở 1 lớp hoạt động tại một thời điểm.");
            }
            if (jdbc.sql("""
                    SELECT EXISTS(SELECT 1 FROM moc_ghi_danh m JOIN ghi_danh g
                         ON (m.tenant_id,m.ghi_danh_id)=(g.tenant_id,g.id)
                         WHERE g.hoc_vien_id=:id AND m.hieu_luc>:date)
                    """).param("id",hocVienId).param("date",ngayBatDau).query(Boolean.class).single()) {
                throw new IllegalStateException("Ngày nhập học phải từ mốc nghỉ hoặc chuyển lớp đã ghi.");
            }

            toSave.add(new GhiDanh(tenantId, hocVienId, req.getLopId(), ngayBatDau));
        }

        if (!toSave.isEmpty()) {
            ghiDanhRepository.saveAll(toSave);
        }

        return layDanhSachGhiDanhTheoLop(req.getLopId());
    }

    /**
     * Lấy danh sách học viên đã ghi danh vào lớp kèm thông tin phụ huynh.
     */
    @Transactional(readOnly = true)
    public List<GhiDanhResponse> layDanhSachGhiDanhTheoLop(UUID lopId) {
        List<GhiDanh> list = ghiDanhRepository.findByLopId(lopId);
        List<GhiDanhResponse> res = new ArrayList<>();

        for (GhiDanh gd : list) {
            HocVien hv = hocVienRepository.findById(gd.getHocVienId()).orElse(null);
            PhuHuynh ph = (hv != null && hv.getPhuHuynhId() != null)
                    ? phuHuynhRepository.findById(hv.getPhuHuynhId()).orElse(null)
                    : null;

            res.add(new GhiDanhResponse(
                    gd.getId(),
                    gd.getLopId(),
                    gd.getHocVienId(),
                    hv != null ? hv.getHoTen() : "Không xác định",
                    hv != null ? hv.getNgaySinh() : null,
                    ph != null ? ph.getHoTen() : null,
                    ph != null ? ph.getSdtZalo() : null,
                    gd.getNgayBatDau(),
                    gd.getTrangThai()));
        }
        return res;
    }

    /**
     * Hủy/kết thúc ghi danh học viên.
     * Nếu đã có hóa đơn hoặc điểm danh, chuyển trạng thái sang 'DA_NGHI'
     * để không làm gãy khóa ngoại lịch sử thanh toán hay điểm danh.
     */
    @Transactional
    public void huyGhiDanh(UUID id) {
        khoaLich.khoaTrungTam();
        GhiDanh gd = layGhiDanhSauKhiKhoaLop(id);

        // Kiểm tra xem đã có hóa đơn học phí gắn với ghi danh này chưa
        boolean daCoHoaDon = !hoaDonHocPhiRepository.findByGhiDanhId(id).isEmpty();

        if (daCoHoaDon || diemDanhRepository.existsByLopAndHocVien(gd.getLopId(), gd.getHocVienId())
                || jdbc.sql("SELECT EXISTS (SELECT 1 FROM moc_ghi_danh WHERE ghi_danh_id=:id)")
                    .param("id", id).query(Boolean.class).single()) {
            // Giữ liên kết với lịch sử đã phát sinh.
            luuMoc(gd, "DA_NGHI", ThoiGianVN.homNay());
            gd.setTrangThai("DA_NGHI");
            ghiDanhRepository.save(gd);
        } else {
            // Chưa có dữ liệu tài chính phát sinh: Cho phép xóa cứng
            ghiDanhRepository.deleteById(id);
        }
    }

    /**
     * Đổi trạng thái ghi danh (ví dụ: DANG_HOC, TAM_NGHI, DA_NGHI, HOAN_THANH).
     */
    @Transactional
    public void doiTrangThai(UUID id, String trangThaiMoi) {
        doiTrangThai(id, trangThaiMoi, ThoiGianVN.homNay());
    }

    @Transactional
    public void doiTrangThai(UUID id, String trangThaiMoi, LocalDate hieuLuc) {
        khoaLich.khoaTrungTam();
        GhiDanh gd = layGhiDanhSauKhiKhoaLop(id);

        List<String> hopLe = List.of("DANG_HOC", "TAM_NGHI", "DA_NGHI", "HOAN_THANH");
        if (!hopLe.contains(trangThaiMoi)) {
            throw new IllegalArgumentException("Trạng thái không hợp lệ: " + trangThaiMoi);
        }

        if ("DANG_HOC".equals(trangThaiMoi) || "TAM_NGHI".equals(trangThaiMoi)) {
            HocVien student = hocVienRepository.findByIdForUpdate(gd.getHocVienId())
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy học viên."));
            if (student.isLuuTru()) throw new IllegalStateException("Hãy khôi phục hồ sơ học viên trước khi mở lại ghi danh.");
        }

        // Nếu chuyển về DANG_HOC, cần kiểm tra xem học viên có đang học lớp nào khác không
        if ("DANG_HOC".equals(trangThaiMoi) && !"DANG_HOC".equals(gd.getTrangThai())) {
            Optional<GhiDanh> lopKhac = ghiDanhRepository.findByHocVienIdAndTrangThai(gd.getHocVienId(), "DANG_HOC");
            if (lopKhac.isPresent() && !lopKhac.get().getId().equals(gd.getId())) {
                throw new IllegalStateException("Học viên này đang theo học ở một lớp khác, không thể kích hoạt lại trạng thái ĐANG HỌC.");
            }
        }

        luuMoc(gd, trangThaiMoi, hieuLuc);
        gd.setTrangThai(trangThaiMoi);
        ghiDanhRepository.save(gd);
    }

    @Transactional
    public void chuyenLop(UUID id, UUID lopMoi, LocalDate hieuLuc) {
        khoaLich.khoaTrungTam();
        GhiDanh source = layGhiDanhSauKhiKhoaLop(id);
        if (!"DANG_HOC".equals(source.getTrangThai()) && !"TAM_NGHI".equals(source.getTrangThai()))
            throw new IllegalStateException("Chỉ chuyển lớp cho ghi danh đang học hoặc bảo lưu.");
        if (lopMoi==null || lopMoi.equals(source.getLopId()) || hieuLuc==null)
            throw new IllegalArgumentException("Chọn lớp mới và ngày hiệu lực.");
        Lop destination = lopRepository.findByIdForUpdate(lopMoi)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp mới."));
        if (!"DANG_MO".equals(destination.getTrangThai())) throw new IllegalStateException("Lớp mới chưa mở.");
        doiTrangThai(source.getId(), "DA_NGHI", hieuLuc);
        var previous = ghiDanhRepository.findByLopId(lopMoi).stream()
                .filter(row -> row.getHocVienId().equals(source.getHocVienId())).findFirst();
        if (previous.isPresent()) {
            doiTrangThai(previous.get().getId(), "DANG_HOC", hieuLuc);
        } else {
            GhiDanhRequest request = new GhiDanhRequest();
            request.setLopId(lopMoi);
            request.setHocVienIds(List.of(source.getHocVienId()));
            request.setNgayBatDau(hieuLuc);
            ghiDanh(request);
        }
        audit.ghi("CHUYEN_LOP", "GHI_DANH", id, Map.of("lopId",source.getLopId()),
                Map.of("lopId",lopMoi,"hieuLuc",hieuLuc));
    }

    private void luuMoc(GhiDanh gd, String state, LocalDate day) {
        if (day == null) day = ThoiGianVN.homNay();
        if (day.isBefore(gd.getNgayBatDau()) || day.isAfter(ThoiGianVN.homNay()))
            throw new IllegalArgumentException("Ngày hiệu lực phải từ ngày ghi danh đến hôm nay.");
        var last = jdbc.sql("SELECT hieu_luc FROM moc_ghi_danh WHERE ghi_danh_id=:id ORDER BY hieu_luc DESC LIMIT 1")
                .param("id",gd.getId()).query(LocalDate.class).optional();
        if (last.isPresent() && day.isBefore(last.get())) throw new IllegalStateException("Ngày hiệu lực phải sau mốc trước.");
        if (last.isEmpty() && day.isAfter(gd.getNgayBatDau()) && !gd.getTrangThai().equals("DANG_HOC")) {
            jdbc.sql("""
                    INSERT INTO moc_ghi_danh(tenant_id,ghi_danh_id,hieu_luc,trang_thai)
                    VALUES(app_tenant_id(),:id,:day,:state)
                    """).param("id",gd.getId()).param("day",gd.getNgayBatDau()).param("state",gd.getTrangThai()).update();
        }
        int added = jdbc.sql("""
                INSERT INTO moc_ghi_danh(tenant_id,ghi_danh_id,hieu_luc,trang_thai)
                VALUES(app_tenant_id(),:id,:day,:state) ON CONFLICT DO NOTHING
                """).param("id",gd.getId()).param("day",day).param("state",state).update();
        if (added==0) {
            if (state.equals(gd.getTrangThai())) return;
            throw new IllegalStateException("Ghi danh đã có mốc khác cùng ngày.");
        }
        audit.ghi("GHI_DANH_HIEU_LUC", "GHI_DANH", gd.getId(), Map.of("trangThai",gd.getTrangThai()),
                Map.of("trangThai",state,"hieuLuc",day));
    }

    private GhiDanh layGhiDanhSauKhiKhoaLop(UUID id) {
        UUID lopId = ghiDanhRepository.findLopIdById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bản ghi ghi danh với ID: " + id));
        lopRepository.findByIdForUpdate(lopId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học"));
        return ghiDanhRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bản ghi ghi danh với ID: " + id));
    }
}
