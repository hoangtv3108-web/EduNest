SET LOCAL lock_timeout = '5s';

CREATE INDEX idx_hoc_vien_tenant_name_page
    ON hoc_vien (tenant_id, ho_ten COLLATE "vi-x-icu" ASC NULLS LAST, id);
