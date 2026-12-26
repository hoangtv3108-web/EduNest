-- Preserve existing referential actions. NOT VALID avoids rewriting or rejecting
-- unresolved historical rows during rollout while enforcing all new references.
ALTER TABLE tai_khoan ADD CONSTRAINT uq_tai_khoan_tenant_id UNIQUE (tenant_id, id);
ALTER TABLE phu_huynh ADD CONSTRAINT uq_phu_huynh_tenant_id UNIQUE (tenant_id, id);
ALTER TABLE hoc_vien ADD CONSTRAINT uq_hoc_vien_tenant_id UNIQUE (tenant_id, id);
ALTER TABLE lop ADD CONSTRAINT uq_lop_tenant_id UNIQUE (tenant_id, id);
ALTER TABLE buoi_hoc ADD CONSTRAINT uq_buoi_hoc_tenant_id UNIQUE (tenant_id, id);
ALTER TABLE ghi_danh ADD CONSTRAINT uq_ghi_danh_tenant_id UNIQUE (tenant_id, id);
ALTER TABLE hoa_don_hoc_phi ADD CONSTRAINT uq_hoa_don_tenant_id UNIQUE (tenant_id, id);

ALTER TABLE phu_huynh ADD CONSTRAINT fk_phu_huynh_tai_khoan_tenant
    FOREIGN KEY (tenant_id, tai_khoan_id) REFERENCES tai_khoan (tenant_id, id)
    ON DELETE SET NULL (tai_khoan_id) NOT VALID;
ALTER TABLE hoc_vien ADD CONSTRAINT fk_hoc_vien_phu_huynh_tenant
    FOREIGN KEY (tenant_id, phu_huynh_id) REFERENCES phu_huynh (tenant_id, id)
    ON DELETE SET NULL (phu_huynh_id) NOT VALID;
ALTER TABLE lop ADD CONSTRAINT fk_lop_giao_vien_tenant
    FOREIGN KEY (tenant_id, giao_vien_id) REFERENCES tai_khoan (tenant_id, id)
    ON DELETE SET NULL (giao_vien_id) NOT VALID;
ALTER TABLE buoi_hoc ADD CONSTRAINT fk_buoi_hoc_lop_tenant
    FOREIGN KEY (tenant_id, lop_id) REFERENCES lop (tenant_id, id)
    ON DELETE CASCADE NOT VALID;
ALTER TABLE ghi_danh ADD CONSTRAINT fk_ghi_danh_hoc_vien_tenant
    FOREIGN KEY (tenant_id, hoc_vien_id) REFERENCES hoc_vien (tenant_id, id)
    ON DELETE CASCADE NOT VALID;
ALTER TABLE ghi_danh ADD CONSTRAINT fk_ghi_danh_lop_tenant
    FOREIGN KEY (tenant_id, lop_id) REFERENCES lop (tenant_id, id)
    ON DELETE CASCADE NOT VALID;
ALTER TABLE diem_danh ADD CONSTRAINT fk_diem_danh_buoi_hoc_tenant
    FOREIGN KEY (tenant_id, buoi_hoc_id) REFERENCES buoi_hoc (tenant_id, id)
    ON DELETE CASCADE NOT VALID;
ALTER TABLE diem_danh ADD CONSTRAINT fk_diem_danh_hoc_vien_tenant
    FOREIGN KEY (tenant_id, hoc_vien_id) REFERENCES hoc_vien (tenant_id, id)
    ON DELETE CASCADE NOT VALID;
ALTER TABLE hoa_don_hoc_phi ADD CONSTRAINT fk_hoa_don_ghi_danh_tenant
    FOREIGN KEY (tenant_id, ghi_danh_id) REFERENCES ghi_danh (tenant_id, id)
    ON DELETE CASCADE NOT VALID;
ALTER TABLE lich_su_nhac_no ADD CONSTRAINT fk_lich_su_nhac_no_hoa_don_tenant
    FOREIGN KEY (tenant_id, hoa_don_id) REFERENCES hoa_don_hoc_phi (tenant_id, id)
    ON DELETE CASCADE NOT VALID;

REVOKE EXECUTE ON PROCEDURE enable_tenant_rls(regclass, text) FROM PUBLIC;
