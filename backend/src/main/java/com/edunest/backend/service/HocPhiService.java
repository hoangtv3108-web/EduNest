package com.edunest.backend.service;

import com.edunest.backend.audit.HanhDongKiemToan;
import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.dto.HoaDonHocPhiResponse;
import com.edunest.backend.dto.TinhHocPhiRequest;
import com.edunest.backend.entity.*;
import com.edunest.backend.repository.*;
import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.util.ThoiGianVN;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
public class HocPhiService {

    private final HoaDonHocPhiRepository hoaDonHocPhiRepository;
    private final LopRepository lopRepository;
    private final BuoiHocRepository buoiHocRepository;
    private final GhiDanhRepository ghiDanhRepository;
    private final NhatKyKiemToanService nhatKy;
    private final KhoaLichHoc khoaLich;
    private final JdbcClient jdbc;

    public static final Set<String> TRANG_THAI_HOP_LE = Set.of("CHUA_THANH_TOAN", "DA_THANH_TOAN");

    public HocPhiService(HoaDonHocPhiRepository hoaDonHocPhiRepository,
            LopRepository lopRepository,
            BuoiHocRepository buoiHocRepository,
            GhiDanhRepository ghiDanhRepository,
            NhatKyKiemToanService nhatKy, KhoaLichHoc khoaLich, JdbcClient jdbc) {
        this.hoaDonHocPhiRepository = hoaDonHocPhiRepository;
        this.lopRepository = lopRepository;
        this.buoiHocRepository = buoiHocRepository;
        this.ghiDanhRepository = ghiDanhRepository;
        this.nhatKy = nhatKy;
        this.khoaLich = khoaLich;
        this.jdbc = jdbc;
    }

    /**
     * Kích hoạt tiến trình tính học phí tự động cho lớp học:
     * - Lấy danh sách ghi danh của lớp
     * - Đếm số buổi học của lớp
     * - Nhân số buổi học với học phí mỗi buổi
     * - Phát sinh và lưu hóa đơn vào bảng hoa_don_hoc_phi với tenant_id hiện tại
     */
    @Transactional
    public List<HoaDonHocPhiResponse> tinhHocPhiTuDong(TinhHocPhiRequest req) {
        khoaLich.khoaTrungTam();
        checkLegacyWrite();
        UUID tenantId = TenantContext.get();
        if (tenantId == null) {
            throw new IllegalStateException("Không xác định được tenant_id của phiên làm việc");
        }

        Lop lop = lopRepository.findByIdForUpdate(req.getLopId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học với ID: " + req.getLopId()));

        String kyHocPhi = req.getKyHocPhi().trim();
        long soBuoi = buoiHocRepository.countByLopIdAndTrangThai(lop.getId(), "ACTIVE");
        BigDecimal tongTien = BigDecimal.valueOf(soBuoi).multiply(lop.getHocPhiMoiBuoi());
        if (tongTien.signum() < 0 || tongTien.compareTo(new BigDecimal("9999999999.99")) > 0 || soBuoi > Integer.MAX_VALUE) {
            throw new IllegalStateException("Tổng học phí hoặc số buổi vượt phạm vi lưu trữ");
        }

        List<GhiDanh> dsGhiDanh = ghiDanhRepository.findByLopId(lop.getId());
        List<HoaDonHocPhi> toSave = new ArrayList<>();
        // Hóa đơn đã tồn tại bị đổi số tiền/hạn đóng: cần ghi nhật ký (điểm đau P1: ai
        // sửa học phí?)
        Map<HoaDonHocPhi, Map<String, Object>> daSua = new LinkedHashMap<>();
        int soHoaDonMoi = 0;

        for (GhiDanh gd : dsGhiDanh) {
            List<HoaDonHocPhi> hoaDonCungKy = hoaDonHocPhiRepository.findByGhiDanhVaKy(gd.getId(), kyHocPhi);
            if (hoaDonCungKy.size() > 1) {
                throw new IllegalStateException("Kỳ học phí đã có hóa đơn trùng. Cần đối soát trước khi tính lại.");
            }
            HoaDonHocPhi hd = hoaDonCungKy.isEmpty() ? null : hoaDonCungKy.getFirst();

            if (hd != null) {
                if ("DA_THANH_TOAN".equals(hd.getTrangThai())) continue;
                if (!"CHUA_THANH_TOAN".equals(hd.getTrangThai())) {
                    throw new IllegalStateException("Hóa đơn có trạng thái lịch sử chưa được đối soát");
                }
                // Chỉ tính lại hóa đơn chưa thanh toán.
                Map<String, Object> truoc = chupHoaDon(hd);
                hd.setSoBuoi((int) soBuoi);
                hd.setSoTien(tongTien);
                hd.setHanDong(req.getHanDong());
                if (!truoc.equals(chupHoaDon(hd))) {
                    daSua.put(hd, truoc);
                }
                toSave.add(hd);
            } else {
                // Phát sinh mới gắn tenant_id hiện tại
                HoaDonHocPhi moi = new HoaDonHocPhi(
                        tenantId,
                        gd.getId(),
                        kyHocPhi,
                        tongTien,
                        (int) soBuoi,
                        req.getHanDong());
                toSave.add(moi);
                soHoaDonMoi++;
            }
        }

        hoaDonHocPhiRepository.saveAllAndFlush(toSave);

        for (Map.Entry<HoaDonHocPhi, Map<String, Object>> e : daSua.entrySet()) {
            nhatKy.ghi(HanhDongKiemToan.SUA_HOA_DON_HOC_PHI, HanhDongKiemToan.DOI_TUONG_HOA_DON,
                    e.getKey().getId(), e.getValue(), chupHoaDon(e.getKey()));
        }
        if (soHoaDonMoi > 0) {
            Map<String, Object> moi = new LinkedHashMap<>();
            moi.put("kyHocPhi", kyHocPhi);
            moi.put("soHoaDonMoi", soHoaDonMoi);
            moi.put("soTien", tongTien);
            moi.put("hanDong", req.getHanDong().toString());
            nhatKy.ghi(HanhDongKiemToan.PHAT_SINH_HOA_DON, HanhDongKiemToan.DOI_TUONG_LOP, lop.getId(), null, moi);
        }
        return layDanhSachHoaDon(req.getLopId(), kyHocPhi);
    }

    /**
     * Lấy danh sách hóa đơn học phí kèm thông tin học viên, lớp, phụ huynh.
     */
    @Transactional(readOnly = true)
    public List<HoaDonHocPhiResponse> layDanhSachHoaDon(UUID lopId, String kyHocPhi) {
        var details = hoaDonHocPhiRepository.listDetails(TenantContext.get(), lopId);
        if (!details.isEmpty()) {
            record Balance(UUID id, BigDecimal daDong, BigDecimal conNo) {}
            Map<UUID, Balance> balances = new HashMap<>();
            jdbc.sql("""
                    SELECT h.id,h.da_dong,h.con_no FROM hoa_don_so_du h JOIN ghi_danh g
                      ON (g.tenant_id,g.id)=(h.tenant_id,h.ghi_danh_id)
                    WHERE g.lop_id=coalesce(:lop,g.lop_id)
                    """).param("lop",lopId).query(Balance.class).list()
                    .forEach(row -> balances.put(row.id(),row));
            details.forEach(detail -> {
                Balance value = balances.get(detail.getId());
                if (value != null) {
                    detail.setSoDu(value.daDong(), value.conNo());
                    if (value.conNo().signum()==0 && detail.getSoTien().signum()>0) detail.setTrangThai("DA_THANH_TOAN");
                }
            });
        }
        if (kyHocPhi == null || kyHocPhi.isBlank()) return details;
        String period = kyHocPhi.trim();
        return details.stream().filter(invoice -> invoice.getKyHocPhi().trim().equalsIgnoreCase(period)).toList();
    }

    /**
     * Cập nhật trạng thái thanh toán của hóa đơn, ghi nhận ngày thanh toán thực tế
     * (phục vụ tỉ lệ đóng đúng hạn)
     * và ghi nhật ký kiểm toán trong cùng transaction. Đặt lại đúng trạng thái hiện
     * tại thì không làm gì.
     */
    @Transactional
    public void capNhatTrangThai(UUID id, String trangThai, Integer version) {
        khoaLich.khoaTrungTam();
        checkLegacyWrite();
        if (!TRANG_THAI_HOP_LE.contains(trangThai)) {
            throw new IllegalArgumentException("Trạng thái hóa đơn không hợp lệ: " + trangThai);
        }
        HoaDonHocPhi hd = hoaDonHocPhiRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy hóa đơn với ID: " + id));
        if (trangThai.equals(hd.getTrangThai())) {
            return;
        }
        if (version != null && !version.equals(hd.getVersion())) {
            throw new IllegalStateException("Hóa đơn đã thay đổi. Hãy tải lại trước khi xác nhận.");
        }
        if (!TRANG_THAI_HOP_LE.contains(hd.getTrangThai())) {
            throw new IllegalStateException("Hóa đơn có trạng thái lịch sử chưa được đối soát");
        }
        if ("DA_THANH_TOAN".equals(trangThai) && hd.getSoTien().signum() <= 0) {
            throw new IllegalStateException("Chỉ ghi nhận thanh toán cho hóa đơn có số tiền dương");
        }
        Map<String, Object> truoc = chupHoaDon(hd);

        boolean daNop = "DA_THANH_TOAN".equals(trangThai);
        hd.setTrangThai(trangThai);
        hd.setNgayThanhToan(daNop ? ThoiGianVN.homNay() : null);
        hoaDonHocPhiRepository.save(hd);

        nhatKy.ghi(daNop ? HanhDongKiemToan.XAC_NHAN_NOP_HOC_PHI : HanhDongKiemToan.HUY_XAC_NHAN_NOP_HOC_PHI,
                HanhDongKiemToan.DOI_TUONG_HOA_DON, hd.getId(), truoc, chupHoaDon(hd));
    }

    private void checkLegacyWrite() {
        if (jdbc.sql("SELECT EXISTS (SELECT 1 FROM ky_thu)").query(Boolean.class).single()) {
            throw new IllegalStateException("Trung tâm đã sử dụng sổ học phí. Hãy ghi nhận giao dịch hoặc phát hành theo kỳ.");
        }
    }

    /**
     * Ảnh chụp các trường quan trọng của hóa đơn để lưu vào du_lieu_cu /
     * du_lieu_moi.
     */
    private static Map<String, Object> chupHoaDon(HoaDonHocPhi hd) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("kyHocPhi", hd.getKyHocPhi());
        m.put("soTien", hd.getSoTien() == null ? null : hd.getSoTien().setScale(2, java.math.RoundingMode.HALF_UP));
        m.put("soBuoi", hd.getSoBuoi());
        m.put("hanDong", hd.getHanDong() == null ? null : hd.getHanDong().toString());
        m.put("trangThai", hd.getTrangThai());
        m.put("ngayThanhToan", hd.getNgayThanhToan() == null ? null : hd.getNgayThanhToan().toString());
        return m;
    }
}
