CREATE TABLE lich_co_dinh (
    tenant_id UUID NOT NULL,
    id UUID NOT NULL,
    nhom_id UUID NOT NULL,
    lop_id UUID NOT NULL,
    phien INTEGER NOT NULL CHECK (phien > 0),
    tu_ngay DATE NOT NULL,
    den_ngay DATE NOT NULL CHECK (den_ngay >= tu_ngay),
    lich_tuan JSONB NOT NULL,
    bien_nhan JSONB NOT NULL,
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, id),
    UNIQUE (tenant_id, lop_id, id),
    UNIQUE (tenant_id, nhom_id, phien),
    FOREIGN KEY (tenant_id, lop_id) REFERENCES lop (tenant_id, id),
    CONSTRAINT fk_lich_nhom FOREIGN KEY (tenant_id, lop_id, nhom_id)
        REFERENCES lich_co_dinh (tenant_id, lop_id, id)
);
CALL enable_tenant_rls('lich_co_dinh');

ALTER TABLE buoi_hoc
    ADD COLUMN trang_thai TEXT NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN lich_co_dinh_id UUID,
    ADD COLUMN buoi_goc_id UUID,
    ADD COLUMN ngay_lich_goc DATE,
    ADD COLUMN sua_rieng BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN phien_lich INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN ly_do_huy TEXT,
    ADD COLUMN huy_luc TIMESTAMPTZ,
    ADD COLUMN huy_boi UUID,
    ADD CONSTRAINT uq_buoi_hoc_tenant_lop_id UNIQUE (tenant_id, lop_id, id),
    ADD CONSTRAINT fk_buoi_lich FOREIGN KEY (tenant_id, lop_id, lich_co_dinh_id)
        REFERENCES lich_co_dinh (tenant_id, lop_id, id),
    ADD CONSTRAINT fk_buoi_goc FOREIGN KEY (tenant_id, lop_id, buoi_goc_id)
        REFERENCES buoi_hoc (tenant_id, lop_id, id),
    ADD CHECK (trang_thai IN ('ACTIVE', 'CANCELLED', 'REPLACED')),
    ADD CHECK ((lich_co_dinh_id IS NULL) = (ngay_lich_goc IS NULL)),
    ADD CHECK (buoi_goc_id IS NULL OR (buoi_goc_id <> id AND lich_co_dinh_id IS NULL)),
    ADD CHECK ((trang_thai = 'CANCELLED') = (huy_luc IS NOT NULL AND ly_do_huy IS NOT NULL));

DROP INDEX uq_buoi_hoc_lop_ngay_gio;
CREATE UNIQUE INDEX uq_buoi_hoc_lop_ngay_gio ON buoi_hoc (lop_id, ngay_hoc, gio_bat_dau)
    WHERE trang_thai = 'ACTIVE';
CREATE UNIQUE INDEX uq_buoi_hoc_bu ON buoi_hoc (tenant_id, buoi_goc_id)
    WHERE buoi_goc_id IS NOT NULL AND trang_thai = 'ACTIVE';
CREATE UNIQUE INDEX uq_buoi_hoc_lich_ngay ON buoi_hoc (tenant_id, lich_co_dinh_id, ngay_lich_goc)
    WHERE lich_co_dinh_id IS NOT NULL;
CREATE INDEX ix_buoi_hoc_lich_active ON buoi_hoc (tenant_id, ngay_hoc)
    WHERE trang_thai = 'ACTIVE';
CREATE INDEX ix_buoi_hoc_cho_bu ON buoi_hoc (tenant_id, ngay_hoc)
    WHERE trang_thai = 'CANCELLED' AND buoi_goc_id IS NULL;
