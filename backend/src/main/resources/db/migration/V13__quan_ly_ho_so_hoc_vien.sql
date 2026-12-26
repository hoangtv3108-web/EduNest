ALTER TABLE hoc_vien ADD COLUMN luu_tru boolean NOT NULL DEFAULT false;

-- Ghi danh và điểm danh giữ hồ sơ đã phát sinh. Hóa đơn và thanh toán
-- được bảo vệ qua ghi danh. Giữ cả hai dạng FK để bảo toàn toàn vẹn tenant.
ALTER TABLE ghi_danh
    DROP CONSTRAINT ghi_danh_hoc_vien_id_fkey,
    DROP CONSTRAINT fk_ghi_danh_hoc_vien_tenant,
    ADD CONSTRAINT ghi_danh_hoc_vien_id_fkey FOREIGN KEY (hoc_vien_id) REFERENCES hoc_vien(id),
    ADD CONSTRAINT fk_ghi_danh_hoc_vien_tenant FOREIGN KEY (tenant_id, hoc_vien_id) REFERENCES hoc_vien(tenant_id, id);

ALTER TABLE diem_danh
    DROP CONSTRAINT diem_danh_hoc_vien_id_fkey,
    DROP CONSTRAINT fk_diem_danh_hoc_vien_tenant,
    ADD CONSTRAINT diem_danh_hoc_vien_id_fkey FOREIGN KEY (hoc_vien_id) REFERENCES hoc_vien(id),
    ADD CONSTRAINT fk_diem_danh_hoc_vien_tenant FOREIGN KEY (tenant_id, hoc_vien_id) REFERENCES hoc_vien(tenant_id, id);

CREATE INDEX idx_ghi_danh_tenant_hoc_vien ON ghi_danh(tenant_id, hoc_vien_id);
CREATE INDEX idx_diem_danh_tenant_hoc_vien ON diem_danh(tenant_id, hoc_vien_id);
