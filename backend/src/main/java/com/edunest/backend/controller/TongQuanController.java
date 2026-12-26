package com.edunest.backend.controller;

import com.edunest.backend.util.ThoiGianVN;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TongQuanController {
    private final JdbcClient jdbc;

    public TongQuanController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record ChiSo(long tongHocVien, long soLopMo, long soDenHan, long soDungHan,
            long soKhongRoNgayThanhToan, long soQuaHan, long soNhacLoi) {}
    public record HocPhiThang(String nhan, BigDecimal daThu, BigDecimal conNo, long soHoaDon) {}
    public record ChuyenCanTuan(String nhan, BigDecimal tiLe) {}
    public record LichHomNay(UUID id, UUID lopId, String tenLop, String giaoVien, LocalTime gioBatDau, boolean daDiemDanh) {}
    public record LichSapToi(UUID id, UUID lopId, String tenLop, LocalDate ngayHoc, LocalTime gioBatDau) {}
    public record TongQuan(LocalDate homNay, ChiSo chiSo, List<HocPhiThang> thuTheoThang,
            List<ChuyenCanTuan> chuyenCan, List<LichHomNay> lichHomNay, LichSapToi lichSapToi, long canHocBu) {}

    @GetMapping("/api/tong-quan")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public TongQuan tongQuan() {
        LocalDate homNay = ThoiGianVN.homNay();
        ChiSo chiSo = jdbc.sql("""
                SELECT (SELECT count(*) FROM ghi_danh WHERE trang_thai = 'DANG_HOC') AS tong_hoc_vien,
                       (SELECT count(*) FROM lop WHERE trang_thai = 'DANG_MO') AS so_lop_mo,
                       count(*) FILTER (WHERE han_dong <= :ngay) AS so_den_han,
                       count(*) FILTER (WHERE han_dong <= :ngay AND con_no=0
                           AND ngay_thanh_toan <= han_dong) AS so_dung_han,
                       count(*) FILTER (WHERE han_dong <= :ngay AND con_no=0 AND da_dong>0
                           AND ngay_thanh_toan IS NULL) AS so_khong_ro_ngay_thanh_toan,
                       count(*) FILTER (WHERE han_dong < :ngay AND con_no>0 AND trang_thai IN ('CHUA_THANH_TOAN','DA_THANH_TOAN')) AS so_qua_han,
                       (SELECT count(*) FROM lich_su_nhac_no WHERE trang_thai = 'LOI') +
                       (SELECT count(*) FROM sms_reminder_event WHERE state IN ('FAILED','UNKNOWN')) AS so_nhac_loi
                FROM hoa_don_so_du
                """).param("ngay", homNay).query(ChiSo.class).single();
        List<HocPhiThang> hocPhi = jdbc.sql("""
                SELECT to_char(han_dong, 'YYYY-MM') AS nhan,
                       coalesce(sum(da_dong),0) AS da_thu,
                       coalesce(sum(con_no),0) AS con_no,
                       count(*) AS so_hoa_don
                FROM hoa_don_so_du
                WHERE han_dong >= :dau AND han_dong < :cuoi
                GROUP BY 1 ORDER BY 1
                """).param("dau", homNay.withDayOfMonth(1).minusMonths(5))
                .param("cuoi", homNay.withDayOfMonth(1).plusMonths(1)).query(HocPhiThang.class).list();
        List<ChuyenCanTuan> chuyenCan = jdbc.sql("""
                SELECT to_char(date_trunc('week', b.ngay_hoc), 'DD/MM/YYYY') AS nhan,
                       round(100.0 * count(*) FILTER (WHERE d.trang_thai = 'CO_MAT') / count(*), 1) AS ti_le
                FROM diem_danh d
                JOIN buoi_hoc b ON b.id = d.buoi_hoc_id AND b.tenant_id = d.tenant_id
                WHERE b.ngay_hoc BETWEEN :dau AND :cuoi
                GROUP BY date_trunc('week', b.ngay_hoc) ORDER BY date_trunc('week', b.ngay_hoc)
                """).param("dau", homNay.minusDays(homNay.getDayOfWeek().getValue() - 1).minusWeeks(7))
                .param("cuoi", homNay).query(ChuyenCanTuan.class).list();
        List<LichHomNay> lich = jdbc.sql("""
                SELECT b.id, b.lop_id, l.ten_lop, a.ho_ten AS giao_vien, b.gio_bat_dau,
                       EXISTS (SELECT 1 FROM diem_danh d
                           WHERE d.buoi_hoc_id = b.id AND d.tenant_id = b.tenant_id) AS da_diem_danh
                FROM buoi_hoc b
                JOIN lop l ON l.id = b.lop_id AND l.tenant_id = b.tenant_id
                LEFT JOIN tai_khoan a ON a.id = l.giao_vien_id AND a.tenant_id = l.tenant_id
                WHERE b.ngay_hoc = :ngay AND b.trang_thai = 'ACTIVE'
                ORDER BY b.gio_bat_dau, b.id
                """).param("ngay", homNay).query(LichHomNay.class).list();
        LichSapToi upcoming = jdbc.sql("""
                SELECT b.id,b.lop_id,l.ten_lop,b.ngay_hoc,b.gio_bat_dau
                FROM buoi_hoc b JOIN lop l ON l.id=b.lop_id AND l.tenant_id=b.tenant_id
                WHERE b.ngay_hoc >= :today AND b.ngay_hoc+b.gio_bat_dau >= :now AND b.trang_thai='ACTIVE'
                ORDER BY b.ngay_hoc,b.gio_bat_dau,b.id LIMIT 1
                """).param("today", homNay).param("now", LocalDateTime.now(ThoiGianVN.MUI_GIO))
                .query(LichSapToi.class).optional().orElse(null);
        long waiting = jdbc.sql("""
                SELECT count(*) FROM buoi_hoc b
                WHERE b.trang_thai='CANCELLED' AND b.buoi_goc_id IS NULL
                  AND NOT EXISTS (SELECT 1 FROM buoi_hoc m WHERE m.tenant_id=b.tenant_id
                                  AND m.buoi_goc_id=b.id AND m.trang_thai='ACTIVE')
                """).query(Long.class).single();
        return new TongQuan(homNay, chiSo, hocPhi, chuyenCan, lich, upcoming, waiting);
    }
}
