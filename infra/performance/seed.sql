\set ON_ERROR_STOP on
SELECT current_database() ~ '^edunest_phase6_[abcdr]_[a-z0-9]+$'
       AND inet_server_addr() = '127.0.0.1'::inet
       AND inet_server_port() = 55432
       AND :tenants BETWEEN 1 AND 100 AND :students BETWEEN 100 AND 200 AS isolated \gset
\if :isolated
\else
    SELECT 1 / 0;
\endif
BEGIN;
CREATE FUNCTION pg_temp.fixture_id(kind text, center integer, row_no integer)
RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
    SELECT md5(kind || ':' || center || ':' || row_no)::uuid
$$;
CREATE TEMP TABLE centers AS
SELECT n, CASE n WHEN 1 THEN :'tenant1'::uuid WHEN 2 THEN :'tenant2'::uuid
                 WHEN 3 THEN :'tenant3'::uuid WHEN 4 THEN :'tenant4'::uuid
                 ELSE pg_temp.fixture_id('tenant', n, 0) END AS id
FROM generate_series(1, :tenants) n;
INSERT INTO tenant (id, ten_trung_tam)
SELECT id, 'Phase6 ' || n FROM centers ON CONFLICT (id) DO NOTHING;
CREATE TEMP TABLE roster AS
SELECT n, id AS tenant_id, s, (s-1) % 5 + 1 AS class_no,
       pg_temp.fixture_id('student', n, s) AS student_id,
       pg_temp.fixture_id('parent', n, s) AS parent_id,
       pg_temp.fixture_id('enroll', n, s) AS enrollment_id
FROM centers CROSS JOIN generate_series(1, :students) s;
INSERT INTO phu_huynh (id, tenant_id, ho_ten)
SELECT parent_id, tenant_id, format('Fixture parent %s-%s', n, s) FROM roster;
INSERT INTO hoc_vien (id, tenant_id, phu_huynh_id, ho_ten, ngay_sinh)
SELECT student_id, tenant_id, parent_id, format('Phase6 %s student %s', n, lpad(s::text, 3, '0')),
       date '2015-06-15' FROM roster;
INSERT INTO lop (id, tenant_id, ten_lop, hoc_phi_moi_buoi)
SELECT pg_temp.fixture_id('class', n, c), id, 'Fixture class ' || c, 150000
FROM centers CROSS JOIN generate_series(1, 5) c;
INSERT INTO buoi_hoc (id, tenant_id, lop_id, ngay_hoc, gio_bat_dau, gio_ket_thuc)
SELECT pg_temp.fixture_id('lesson', n, c), id, pg_temp.fixture_id('class', n, c),
       date '2026-12-01' + c, time '18:00', time '19:30'
FROM centers CROSS JOIN generate_series(1, 5) c;
INSERT INTO ghi_danh (id, tenant_id, hoc_vien_id, lop_id, ngay_bat_dau)
SELECT enrollment_id, tenant_id, student_id, pg_temp.fixture_id('class', n, class_no),
       date '2026-12-01' FROM roster;
INSERT INTO diem_danh (tenant_id, buoi_hoc_id, hoc_vien_id, trang_thai)
SELECT tenant_id, pg_temp.fixture_id('lesson', n, class_no), student_id, 'CO_MAT' FROM roster;
INSERT INTO hoa_don_hoc_phi (tenant_id, ghi_danh_id, ky_hoc_phi, so_tien, so_buoi, han_dong,
                             trang_thai, ngay_thanh_toan)
SELECT tenant_id, enrollment_id, '2026-12', 150000, 1, date '2026-12-07',
       CASE WHEN s % 4 = 0 THEN 'DA_THANH_TOAN' ELSE 'CHUA_THANH_TOAN' END,
       CASE WHEN s % 4 = 0 THEN date '2026-12-06' END FROM roster;
INSERT INTO nhat_ky_kiem_toan (tenant_id, hanh_dong, doi_tuong_loai)
SELECT id, 'XAC_NHAN_NOP_HOC_PHI', 'HOA_DON' FROM centers;
INSERT INTO sms_reminder_event (tenant_id, invoice_id, parent_id, period, milestone,
                                due_on, amount_due, reminder_day, state)
SELECT invoice.tenant_id, invoice.id, roster.parent_id, invoice.ky_hoc_phi, '0',
       invoice.han_dong, invoice.so_tien, invoice.han_dong,
       CASE roster.s WHEN 1 THEN 'UNKNOWN' ELSE 'PENDING' END
FROM roster JOIN hoa_don_hoc_phi invoice ON invoice.ghi_danh_id = roster.enrollment_id
WHERE roster.s IN (1, 2);
INSERT INTO sms_reminder_attempt (tenant_id, event_id, channel, state, seen_recipient, provider_code)
SELECT tenant_id, id, 'SMS', 'UNKNOWN', 'synthetic', 'FIXTURE'
FROM sms_reminder_event WHERE state='UNKNOWN';
COMMIT;
ANALYZE;
