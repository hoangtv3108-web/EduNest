\set ON_ERROR_STOP on
BEGIN READ ONLY;
SELECT set_config('app.tenant_id', :'tenant', true);
\echo legacy students
EXPLAIN (ANALYZE, BUFFERS) SELECT id, ho_ten, ngay_sinh, phu_huynh_id FROM hoc_vien;
\echo legacy parents
EXPLAIN (ANALYZE, BUFFERS) SELECT id, ho_ten, sdt_zalo, email FROM phu_huynh;
\echo paginated total
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM hoc_vien WHERE tenant_id = :'tenant'::uuid;
\echo paginated join
EXPLAIN (ANALYZE, BUFFERS)
SELECT h.id, h.ho_ten, h.ngay_sinh, h.phu_huynh_id, p.ho_ten, p.sdt_zalo, p.email
FROM hoc_vien h
LEFT JOIN phu_huynh p ON p.tenant_id = h.tenant_id AND p.id = h.phu_huynh_id
WHERE h.tenant_id = :'tenant'::uuid
ORDER BY h.ho_ten COLLATE "vi-x-icu" ASC NULLS LAST, h.id LIMIT 10;
\echo active enrollments
EXPLAIN (ANALYZE, BUFFERS)
SELECT hoc_vien_id FROM ghi_danh WHERE lop_id = md5('class:1:1')::uuid AND trang_thai = 'DANG_HOC';
\echo attendance
EXPLAIN (ANALYZE, BUFFERS)
SELECT hoc_vien_id, trang_thai FROM diem_danh WHERE buoi_hoc_id = md5('lesson:1:1')::uuid;
\echo overdue invoices
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, so_tien FROM hoa_don_hoc_phi
WHERE tenant_id = :'tenant'::uuid AND trang_thai = 'CHUA_THANH_TOAN' AND han_dong < CURRENT_DATE;
\echo tuition report
EXPLAIN (ANALYZE, BUFFERS)
SELECT trang_thai, sum(so_tien) FROM hoa_don_hoc_phi
WHERE tenant_id = :'tenant'::uuid AND han_dong >= DATE '2026-12-01' AND han_dong < DATE '2027-01-01'
GROUP BY trang_thai;
\echo audit
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, hanh_dong FROM nhat_ky_kiem_toan WHERE tenant_id = :'tenant'::uuid ORDER BY thoi_gian DESC LIMIT 20;
\echo queue
EXPLAIN (ANALYZE, BUFFERS)
SELECT id FROM sms_reminder_event WHERE tenant_id = :'tenant'::uuid
AND state IN ('PENDING','RETRY_PENDING','FALLBACK_PENDING') AND next_at <= now() ORDER BY next_at,id LIMIT 1;
ROLLBACK;
