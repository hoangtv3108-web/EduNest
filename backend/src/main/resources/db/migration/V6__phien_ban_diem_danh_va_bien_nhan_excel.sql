ALTER TABLE diem_danh ADD COLUMN version integer NOT NULL DEFAULT 0;

CREATE TABLE bien_nhan_nhap_excel (
    tenant_id uuid NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
    sha256 char(64) NOT NULL,
    PRIMARY KEY (tenant_id, sha256)
);

CALL enable_tenant_rls('bien_nhan_nhap_excel', 'tenant_id');
REVOKE UPDATE, DELETE ON bien_nhan_nhap_excel FROM edunest_app;
