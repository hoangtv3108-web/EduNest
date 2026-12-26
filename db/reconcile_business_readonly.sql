-- psql -X -v ON_ERROR_STOP=1 -f db/reconcile_business_readonly.sql
-- Outputs aggregate counts only; the caller's RLS scope still applies.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
WITH wrong_links AS (
    SELECT 'hoc_vien.phu_huynh' AS relationship FROM hoc_vien h
      LEFT JOIN phu_huynh p ON p.id = h.phu_huynh_id AND p.tenant_id = h.tenant_id
      WHERE h.phu_huynh_id IS NOT NULL AND p.id IS NULL
    UNION ALL
    SELECT 'phu_huynh.tai_khoan' FROM phu_huynh p
      LEFT JOIN tai_khoan a ON a.id = p.tai_khoan_id AND a.tenant_id = p.tenant_id AND a.vai_tro = 'PARENT'
      WHERE p.tai_khoan_id IS NOT NULL AND a.id IS NULL
    UNION ALL
    SELECT 'lop.giao_vien' FROM lop l
      LEFT JOIN tai_khoan a ON a.id = l.giao_vien_id AND a.tenant_id = l.tenant_id AND a.vai_tro = 'TEACHER'
      WHERE l.giao_vien_id IS NOT NULL AND a.id IS NULL
    UNION ALL
    SELECT 'buoi_hoc.lop' FROM buoi_hoc b LEFT JOIN lop l ON l.id = b.lop_id AND l.tenant_id = b.tenant_id WHERE l.id IS NULL
    UNION ALL
    SELECT 'ghi_danh.hoc_vien_lop' FROM ghi_danh g
      LEFT JOIN hoc_vien h ON h.id = g.hoc_vien_id AND h.tenant_id = g.tenant_id
      LEFT JOIN lop l ON l.id = g.lop_id AND l.tenant_id = g.tenant_id
      WHERE h.id IS NULL OR l.id IS NULL
    UNION ALL
    SELECT 'diem_danh.buoi_hoc_vien' FROM diem_danh d
      LEFT JOIN hoc_vien h ON h.id = d.hoc_vien_id AND h.tenant_id = d.tenant_id
      LEFT JOIN buoi_hoc b ON b.id = d.buoi_hoc_id AND b.tenant_id = d.tenant_id
      WHERE h.id IS NULL OR b.id IS NULL
    UNION ALL
    SELECT 'hoa_don.ghi_danh' FROM hoa_don_hoc_phi h
      LEFT JOIN ghi_danh g ON g.id = h.ghi_danh_id AND g.tenant_id = h.tenant_id WHERE g.id IS NULL
    UNION ALL
    SELECT 'nhac_no.hoa_don' FROM lich_su_nhac_no n
      LEFT JOIN hoa_don_hoc_phi h ON h.id = n.hoa_don_id AND h.tenant_id = n.tenant_id WHERE h.id IS NULL
), checks AS (
    SELECT '01_tenant_trong_pham_vi' AS check_name, count(*) AS row_count FROM tenant
    UNION ALL SELECT '02_hoa_don_trong_pham_vi', count(*) FROM hoa_don_hoc_phi
    UNION ALL SELECT '03_quan_he_sai_tenant_hoac_vai_tro', count(*) FROM wrong_links
    UNION ALL SELECT '04_hoa_don_trung_ghi_danh_ky', coalesce(sum(c - 1), 0)::bigint FROM (
        SELECT count(*) c FROM hoa_don_hoc_phi GROUP BY tenant_id, ghi_danh_id, lower(btrim(ky_hoc_phi)) HAVING count(*) > 1
    ) duplicates
    UNION ALL SELECT '05_hoa_don_gia_tri_khong_hop_le', count(*) FROM hoa_don_hoc_phi
      WHERE so_tien < 0 OR so_buoi < 0 OR btrim(ky_hoc_phi) = ''
    UNION ALL SELECT '06_hoa_don_trang_thai_khong_hop_le', count(*) FROM hoa_don_hoc_phi
      WHERE trang_thai NOT IN ('DA_THANH_TOAN', 'CHUA_THANH_TOAN')
    UNION ALL SELECT '07_da_thu_thieu_ngay', count(*) FROM hoa_don_hoc_phi WHERE trang_thai = 'DA_THANH_TOAN' AND ngay_thanh_toan IS NULL
    UNION ALL SELECT '08_chua_thu_co_ngay_thanh_toan', count(*) FROM hoa_don_hoc_phi WHERE trang_thai = 'CHUA_THANH_TOAN' AND ngay_thanh_toan IS NOT NULL
    UNION ALL SELECT '09_da_thu_so_tien_bang_khong', count(*) FROM hoa_don_hoc_phi WHERE trang_thai = 'DA_THANH_TOAN' AND so_tien = 0
    UNION ALL SELECT '10_diem_danh_khong_co_ghi_danh_dung_ngay', count(*)
      FROM diem_danh d JOIN buoi_hoc b ON b.id = d.buoi_hoc_id AND b.tenant_id = d.tenant_id
      WHERE NOT EXISTS (SELECT 1 FROM ghi_danh g WHERE g.tenant_id = d.tenant_id
                         AND g.lop_id = b.lop_id AND g.hoc_vien_id = d.hoc_vien_id AND g.ngay_bat_dau <= b.ngay_hoc)
    UNION ALL SELECT '11_diem_danh_trang_thai_khong_hop_le', count(*) FROM diem_danh WHERE trang_thai NOT IN ('CO_MAT','VANG','CO_PHEP')
    UNION ALL SELECT '12_phu_huynh_trung_so_can_doi_chieu', coalesce(sum(c - 1), 0)::bigint FROM (
       SELECT count(*) c FROM phu_huynh WHERE nullif(btrim(sdt_zalo), '') IS NOT NULL
       GROUP BY tenant_id, btrim(sdt_zalo) HAVING count(*) > 1
    ) duplicates
    UNION ALL SELECT '13_hoc_vien_trung_thong_tin_can_doi_chieu', coalesce(sum(c - 1), 0)::bigint FROM (
       SELECT count(*) c FROM hoc_vien WHERE ngay_sinh IS NOT NULL AND phu_huynh_id IS NOT NULL
       GROUP BY tenant_id, phu_huynh_id, lower(btrim(ho_ten)), ngay_sinh HAVING count(*) > 1
    ) duplicates
    UNION ALL SELECT '14_buoi_hoc_khung_gio_khong_hop_le', count(*) FROM buoi_hoc WHERE gio_ket_thuc <= gio_bat_dau
    UNION ALL SELECT '15_nhac_da_gui_lap_lai', coalesce(sum(c - 1), 0)::bigint FROM (
        SELECT count(*) c FROM lich_su_nhac_no WHERE trang_thai = 'DA_GUI'
        GROUP BY tenant_id, hoa_don_id, kenh_gui HAVING count(*) > 1
    ) duplicates
    UNION ALL SELECT '16_hoa_don_ky_dang_thang_khac_thang_den_han_can_doi_chieu', count(*) FROM hoa_don_hoc_phi
      WHERE btrim(ky_hoc_phi) ~* '^Tháng [0-9]{1,2}/[0-9]{4}$'
        AND lower(btrim(ky_hoc_phi)) NOT IN (lower(to_char(han_dong, '"Tháng "FMMM/YYYY')), lower(to_char(han_dong, '"Tháng "MM/YYYY')))
)
SELECT check_name, row_count FROM checks ORDER BY check_name;
SELECT count(*) AS so_hoa_don, coalesce(sum(so_tien),0) AS phai_thu,
       coalesce(sum(so_tien) FILTER (WHERE trang_thai='DA_THANH_TOAN'),0) AS da_thu,
       coalesce(sum(so_tien) FILTER (WHERE trang_thai='CHUA_THANH_TOAN'),0) AS chua_thu,
       coalesce(sum(so_tien) FILTER (WHERE trang_thai NOT IN ('DA_THANH_TOAN','CHUA_THANH_TOAN')),0) AS trang_thai_khac
FROM hoa_don_hoc_phi;
COMMIT;
