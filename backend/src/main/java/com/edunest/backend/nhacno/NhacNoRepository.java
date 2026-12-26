package com.edunest.backend.nhacno;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Truy vấn thô cho nhắc nợ. Mọi hàm phải chạy trong transaction có
 * TenantContext (RLS tự lọc theo tenant).
 * Không đặt @Transactional ở đây: NhacNoService quyết định ranh giới
 * transaction.
 */
@Repository
public class NhacNoRepository {

    private final JdbcClient jdbc;

    public NhacNoRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Hóa đơn chưa thanh toán có hạn đóng trong [tu, den], kèm thông tin phụ huynh
     * để soạn tin.
     */
    public List<ThongTinNhac> timHoaDonDenHan(LocalDate tu, LocalDate den) {
        return jdbc.sql("""
                SELECT hd.id, tn.ten_trung_tam, ph.ho_ten AS ten_phu_huynh, ph.email, ph.sdt_zalo,
                       hv.ho_ten AS ten_hoc_vien, l.ten_lop, hd.ky_hoc_phi, hd.con_no AS so_tien, hd.han_dong
                FROM hoa_don_so_du hd
                JOIN ghi_danh gd ON gd.id = hd.ghi_danh_id
                JOIN hoc_vien hv ON hv.id = gd.hoc_vien_id
                JOIN lop l ON l.id = gd.lop_id
                JOIN tenant tn ON tn.id = hd.tenant_id
                LEFT JOIN phu_huynh ph ON ph.id = hv.phu_huynh_id
                WHERE hd.trang_thai IN ('CHUA_THANH_TOAN','DA_THANH_TOAN') AND hd.con_no > 0
                  AND hd.han_dong BETWEEN :tu AND :den
                ORDER BY hd.han_dong, hv.ho_ten
                """)
                .param("tu", tu)
                .param("den", den)
                .query((rs, n) -> new ThongTinNhac(
                        rs.getObject("id", UUID.class),
                        rs.getString("ten_trung_tam"),
                        rs.getString("ten_phu_huynh"),
                        rs.getString("email"),
                        rs.getString("sdt_zalo"),
                        rs.getString("ten_hoc_vien"),
                        rs.getString("ten_lop"),
                        rs.getString("ky_hoc_phi"),
                        rs.getBigDecimal("so_tien"),
                        rs.getObject("han_dong", LocalDate.class)))
                .list();
    }

    public boolean hoaDonVanCanNhac(ThongTinNhac snapshot) {
        if (jdbc.sql("SELECT id FROM hoa_don_hoc_phi WHERE id=:hd FOR UPDATE")
                .param("hd",snapshot.hoaDonId()).query(UUID.class).optional().isEmpty()) return false;
        return jdbc.sql("""
                SELECT id FROM hoa_don_so_du
                WHERE id = :hd AND trang_thai IN ('CHUA_THANH_TOAN','DA_THANH_TOAN')
                  AND han_dong = :hanDong AND con_no = :soTien AND con_no > 0
                """)
                .param("hd", snapshot.hoaDonId()).param("hanDong", snapshot.hanDong())
                .param("soTien", snapshot.soTien())
                .query(UUID.class).optional().isPresent();
    }

    public List<LichSuNhacNoResponse> layLichSu(int gioiHan) {
        return jdbc.sql("""
                SELECT ls.id, ls.hoa_don_id, hv.ho_ten AS ten_hoc_vien, l.ten_lop, hd.ky_hoc_phi,
                       ls.ngay_nhac, ls.kenh_gui, ls.trang_thai, ls.nguoi_nhan, ls.chi_tiet_loi, ls.ngay_tao
                FROM lich_su_nhac_no ls
                JOIN hoa_don_hoc_phi hd ON hd.id = ls.hoa_don_id
                JOIN ghi_danh gd ON gd.id = hd.ghi_danh_id
                JOIN hoc_vien hv ON hv.id = gd.hoc_vien_id
                JOIN lop l ON l.id = gd.lop_id
                ORDER BY ls.ngay_tao DESC
                LIMIT :gh
                """)
                .param("gh", gioiHan)
                .query((rs, n) -> new LichSuNhacNoResponse(
                        rs.getObject("id", UUID.class),
                        rs.getObject("hoa_don_id", UUID.class),
                        rs.getString("ten_hoc_vien"),
                        rs.getString("ten_lop"),
                        rs.getString("ky_hoc_phi"),
                        rs.getObject("ngay_nhac", LocalDate.class),
                        KenhGui.valueOf(rs.getString("kenh_gui")),
                        rs.getString("trang_thai"),
                        rs.getString("nguoi_nhan"),
                        rs.getString("chi_tiet_loi"),
                        rs.getObject("ngay_tao", java.time.OffsetDateTime.class)))
                .list();
    }
}
