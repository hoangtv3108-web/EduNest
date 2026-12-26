package com.edunest.backend.controller;

import com.edunest.backend.service.SoHocPhiService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@RestController
@RequestMapping("/api/phu-huynh")
@Transactional(readOnly = true)
public class PhuHuynhController {
    private static final String HOC_VIEN_DUOC_LIEN_KET = """
            JOIN phu_huynh p ON p.id = h.phu_huynh_id AND p.tenant_id = h.tenant_id
            JOIN tai_khoan a ON a.id = p.tai_khoan_id AND a.tenant_id = p.tenant_id
            WHERE a.keycloak_sub = :sub AND a.vai_tro = 'PARENT'
            """;

    private final JdbcClient jdbc;
    private final SoHocPhiService soHocPhi;

    public PhuHuynhController(JdbcClient jdbc, SoHocPhiService soHocPhi) {
        this.jdbc = jdbc;
        this.soHocPhi = soHocPhi;
    }

    public record DiemDanhCon(UUID id, String tenHocVien, String tenLop, LocalDate ngayHoc,
            String trangThai, String ghiChu) {}

    public record HoaDonCon(UUID id, String tenHocVien, String tenLop, String kyHocPhi, int soBuoi,
            BigDecimal soTien, LocalDate hanDong, String trangThai, BigDecimal daDong, BigDecimal conNo) {}

    @GetMapping("/hoa-don/{id}")
    public SoHocPhiService.ChiTiet chiTiet(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return soHocPhi.chiTiet(id, jwt.getSubject());
    }

    public record LichCon(UUID id, UUID hocVienId, String tenHocVien, String tenLop, LocalDate ngayHoc,
                          LocalTime gioBatDau, LocalTime gioKetThuc, String trangThai, boolean hocBu) {}

    @GetMapping("/lich")
    public List<LichCon> lich(@AuthenticationPrincipal Jwt jwt, @RequestParam LocalDate tu,
                              @RequestParam LocalDate den) {
        if (den.isBefore(tu) || den.isAfter(tu.plusMonths(3))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Khoảng ngày chỉ tối đa 3 tháng.");
        }
        return jdbc.sql("""
                SELECT b.id,h.id AS hoc_vien_id,h.ho_ten AS ten_hoc_vien,l.ten_lop,b.ngay_hoc,
                       b.gio_bat_dau,b.gio_ket_thuc,b.trang_thai,(b.buoi_goc_id IS NOT NULL) AS hoc_bu
                FROM buoi_hoc b
                JOIN lop l ON l.id=b.lop_id AND l.tenant_id=b.tenant_id
                JOIN ghi_danh g ON g.lop_id=l.id AND g.tenant_id=l.tenant_id AND g.ngay_bat_dau<=b.ngay_hoc
                JOIN hoc_vien h ON h.id=g.hoc_vien_id AND h.tenant_id=g.tenant_id
                """ + HOC_VIEN_DUOC_LIEN_KET + """
                AND b.ngay_hoc BETWEEN :tu AND :den AND b.trang_thai<>'REPLACED'
                AND (g.trang_thai='DANG_HOC' OR EXISTS (
                    SELECT 1 FROM diem_danh d WHERE d.tenant_id=b.tenant_id AND d.buoi_hoc_id=b.id AND d.hoc_vien_id=h.id))
                ORDER BY b.ngay_hoc,b.gio_bat_dau,b.id,h.id
                """).param("sub", jwt.getSubject()).param("tu", tu).param("den", den).query(LichCon.class).list();
    }

    @GetMapping("/diem-danh")
    public List<DiemDanhCon> diemDanh(@AuthenticationPrincipal Jwt jwt) {
        return jdbc.sql("""
                SELECT d.id, h.ho_ten AS ten_hoc_vien, l.ten_lop, b.ngay_hoc, d.trang_thai, d.ghi_chu
                FROM diem_danh d
                JOIN buoi_hoc b ON b.id = d.buoi_hoc_id AND b.tenant_id = d.tenant_id
                JOIN lop l ON l.id = b.lop_id AND l.tenant_id = b.tenant_id
                JOIN hoc_vien h ON h.id = d.hoc_vien_id AND h.tenant_id = d.tenant_id
                """ + HOC_VIEN_DUOC_LIEN_KET + " ORDER BY b.ngay_hoc DESC, b.gio_bat_dau DESC, d.id")
                .param("sub", jwt.getSubject()).query(DiemDanhCon.class).list();
    }

    @GetMapping("/hoa-don")
    public List<HoaDonCon> hoaDon(@AuthenticationPrincipal Jwt jwt) {
        return jdbc.sql("""
                SELECT hd.id, h.ho_ten AS ten_hoc_vien, l.ten_lop, hd.ky_hoc_phi, hd.so_buoi,
                       hd.phai_thu AS so_tien, hd.han_dong,
                       CASE WHEN hd.con_no=0 AND (hd.thang_ky_thu IS NOT NULL OR hd.da_dong>0) THEN 'DA_THANH_TOAN'
                            WHEN hd.da_dong>0 AND hd.con_no>0 THEN 'MOT_PHAN' ELSE hd.trang_thai END AS trang_thai,
                       hd.da_dong,hd.con_no
                FROM hoa_don_so_du hd
                JOIN ghi_danh g ON g.id = hd.ghi_danh_id AND g.tenant_id = hd.tenant_id
                JOIN lop l ON l.id = g.lop_id AND l.tenant_id = g.tenant_id
                JOIN hoc_vien h ON h.id = g.hoc_vien_id AND h.tenant_id = g.tenant_id
                """ + HOC_VIEN_DUOC_LIEN_KET + " ORDER BY hd.han_dong DESC, hd.id")
                .param("sub", jwt.getSubject()).query(HoaDonCon.class).list();
    }
}
