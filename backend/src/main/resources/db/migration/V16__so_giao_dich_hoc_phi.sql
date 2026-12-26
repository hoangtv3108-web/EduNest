CREATE TABLE ky_thu (
    tenant_id UUID NOT NULL REFERENCES tenant(id),
    thang DATE NOT NULL CHECK (EXTRACT(DAY FROM thang) = 1),
    han_dong DATE NOT NULL,
    khoa_luc TIMESTAMPTZ,
    chot_so JSONB,
    PRIMARY KEY (tenant_id, thang),
    CHECK ((khoa_luc IS NULL) = (chot_so IS NULL))
);

ALTER TABLE hoa_don_hoc_phi ADD COLUMN thang_ky_thu DATE;
ALTER TABLE hoa_don_hoc_phi ADD CONSTRAINT fk_hoa_don_ky_thu
    FOREIGN KEY (tenant_id, thang_ky_thu) REFERENCES ky_thu (tenant_id, thang);
CREATE UNIQUE INDEX uq_hoa_don_ghi_danh_thang ON hoa_don_hoc_phi (tenant_id, ghi_danh_id, thang_ky_thu)
    WHERE thang_ky_thu IS NOT NULL;

CREATE TABLE hoc_phi_buoi (
    tenant_id UUID NOT NULL,
    hoa_don_id UUID NOT NULL,
    buoi_goc_id UUID NOT NULL,
    don_gia NUMERIC(12,2) NOT NULL CHECK (don_gia >= 0),
    PRIMARY KEY (tenant_id, hoa_don_id, buoi_goc_id),
    FOREIGN KEY (tenant_id, hoa_don_id) REFERENCES hoa_don_hoc_phi (tenant_id,id),
    FOREIGN KEY (tenant_id, buoi_goc_id) REFERENCES buoi_hoc (tenant_id,id)
);

CREATE TABLE moc_ghi_danh (
    tenant_id UUID NOT NULL,
    ghi_danh_id UUID NOT NULL,
    hieu_luc DATE NOT NULL,
    trang_thai TEXT NOT NULL CHECK (trang_thai IN ('DANG_HOC','TAM_NGHI','DA_NGHI','HOAN_THANH')),
    PRIMARY KEY (tenant_id, ghi_danh_id, hieu_luc),
    FOREIGN KEY (tenant_id, ghi_danh_id) REFERENCES ghi_danh (tenant_id,id) ON DELETE CASCADE
);

CREATE TABLE giao_dich_hoc_phi (
    tenant_id UUID NOT NULL,
    id UUID NOT NULL,
    hoa_don_id UUID NOT NULL,
    thang_ghi_so DATE NOT NULL,
    loai TEXT NOT NULL CHECK (loai IN ('THU','HOAN','GIAM')),
    ma_chung_tu TEXT NOT NULL,
    so_tien NUMERIC(12,2) NOT NULL CHECK (so_tien > 0),
    ngay_giao_dich DATE NOT NULL,
    ghi_nhan_luc TIMESTAMPTZ NOT NULL DEFAULT now(),
    phuong_thuc TEXT CHECK (phuong_thuc IN ('TIEN_MAT','CHUYEN_KHOAN')),
    ly_do TEXT,
    giao_dich_goc UUID,
    buoi_goc_id UUID,
    yeu_cau JSONB NOT NULL,
    PRIMARY KEY (tenant_id, id),
    UNIQUE (tenant_id, ma_chung_tu),
    UNIQUE (tenant_id, hoa_don_id, id),
    FOREIGN KEY (tenant_id, hoa_don_id) REFERENCES hoa_don_hoc_phi (tenant_id,id),
    FOREIGN KEY (tenant_id, thang_ghi_so) REFERENCES ky_thu (tenant_id,thang),
    FOREIGN KEY (tenant_id, hoa_don_id, giao_dich_goc)
        REFERENCES giao_dich_hoc_phi (tenant_id,hoa_don_id,id),
    FOREIGN KEY (tenant_id, hoa_don_id, buoi_goc_id)
        REFERENCES hoc_phi_buoi (tenant_id,hoa_don_id,buoi_goc_id),
    CHECK ((loai = 'HOAN') = (giao_dich_goc IS NOT NULL)),
    CHECK ((loai IN ('THU','HOAN')) = (phuong_thuc IS NOT NULL)),
    CHECK (loai = 'THU' OR nullif(btrim(ly_do), '') IS NOT NULL),
    CHECK (buoi_goc_id IS NULL OR loai = 'GIAM'),
    CHECK (ngay_giao_dich >= thang_ghi_so AND ngay_giao_dich < thang_ghi_so + INTERVAL '1 month')
);
CREATE UNIQUE INDEX uq_giam_buoi ON giao_dich_hoc_phi (tenant_id, hoa_don_id, buoi_goc_id) WHERE buoi_goc_id IS NOT NULL;
CREATE INDEX ix_hoc_phi_hoan ON giao_dich_hoc_phi (tenant_id, giao_dich_goc) WHERE loai='HOAN';
CREATE INDEX ix_hoc_phi_dong_tien ON giao_dich_hoc_phi (tenant_id, thang_ghi_so, ngay_giao_dich);

CALL enable_tenant_rls('ky_thu');
CALL enable_tenant_rls('hoc_phi_buoi');
CALL enable_tenant_rls('moc_ghi_danh');
CALL enable_tenant_rls('giao_dich_hoc_phi');

REVOKE UPDATE, DELETE, TRUNCATE ON hoc_phi_buoi, moc_ghi_danh, giao_dich_hoc_phi FROM edunest_app;
REVOKE DELETE, TRUNCATE ON ky_thu FROM edunest_app;
GRANT SELECT, INSERT ON hoc_phi_buoi, moc_ghi_danh, giao_dich_hoc_phi TO edunest_app;
GRANT SELECT, INSERT, UPDATE ON ky_thu TO edunest_app;

CREATE VIEW hoa_don_so_du WITH (security_invoker=true) AS
SELECT h.*, b.mien_giam, b.da_dong, h.so_tien-b.mien_giam AS phai_thu,
       h.so_tien-b.mien_giam-b.da_dong AS con_no
FROM hoa_don_hoc_phi h
CROSS JOIN LATERAL (
    SELECT coalesce(sum(g.so_tien) FILTER (WHERE g.loai='GIAM'),0) AS mien_giam,
           CASE WHEN h.thang_ky_thu IS NULL AND h.trang_thai='DA_THANH_TOAN' THEN h.so_tien ELSE 0 END
             + coalesce(sum(CASE g.loai WHEN 'THU' THEN g.so_tien WHEN 'HOAN' THEN -g.so_tien ELSE 0 END),0) AS da_dong
    FROM giao_dich_hoc_phi g WHERE (g.tenant_id,g.hoa_don_id)=(h.tenant_id,h.id)
) b;
GRANT SELECT ON hoa_don_so_du TO edunest_app;

