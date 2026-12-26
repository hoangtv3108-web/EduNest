-- Validate without rewriting rows or disabling FORCE RLS. A lock timeout leaves Flyway
-- free to retry the transactional migration in a quieter maintenance window.
SET LOCAL lock_timeout = '5s';

ALTER TABLE phu_huynh VALIDATE CONSTRAINT fk_phu_huynh_tai_khoan_tenant;
ALTER TABLE hoc_vien VALIDATE CONSTRAINT fk_hoc_vien_phu_huynh_tenant;
ALTER TABLE lop VALIDATE CONSTRAINT fk_lop_giao_vien_tenant;
ALTER TABLE buoi_hoc VALIDATE CONSTRAINT fk_buoi_hoc_lop_tenant;
ALTER TABLE ghi_danh VALIDATE CONSTRAINT fk_ghi_danh_hoc_vien_tenant;
ALTER TABLE ghi_danh VALIDATE CONSTRAINT fk_ghi_danh_lop_tenant;
ALTER TABLE diem_danh VALIDATE CONSTRAINT fk_diem_danh_buoi_hoc_tenant;
ALTER TABLE diem_danh VALIDATE CONSTRAINT fk_diem_danh_hoc_vien_tenant;
ALTER TABLE hoa_don_hoc_phi VALIDATE CONSTRAINT fk_hoa_don_ghi_danh_tenant;
ALTER TABLE lich_su_nhac_no VALIDATE CONSTRAINT fk_lich_su_nhac_no_hoa_don_tenant;
