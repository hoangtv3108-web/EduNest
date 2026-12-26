ALTER TABLE giao_dich_hoc_phi DROP CONSTRAINT giao_dich_hoc_phi_phuong_thuc_check;
ALTER TABLE giao_dich_hoc_phi ADD CONSTRAINT giao_dich_hoc_phi_phuong_thuc_check
    CHECK (phuong_thuc IN ('TIEN_MAT','CHUYEN_KHOAN','KHONG_RO'));

CREATE FUNCTION kiem_tra_giao_dich_hoc_phi() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    so_du NUMERIC;
    kha_hoan NUMERIC;
    ngay_goc DATE;
    ky_khoa TIMESTAMPTZ;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended('edunest.calendar:' || NEW.tenant_id::text, 0));
    SELECT khoa_luc INTO ky_khoa FROM ky_thu WHERE tenant_id=NEW.tenant_id AND thang=NEW.thang_ghi_so FOR UPDATE;
    IF NOT FOUND OR ky_khoa IS NOT NULL THEN
        RAISE EXCEPTION 'Kỳ ghi sổ không tồn tại hoặc đã khóa' USING ERRCODE='23514';
    END IF;
    PERFORM 1 FROM hoa_don_hoc_phi WHERE tenant_id=NEW.tenant_id AND id=NEW.hoa_don_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Hóa đơn không tồn tại trong trung tâm' USING ERRCODE='23503';
    END IF;
    IF NEW.loai IN ('THU','GIAM') THEN
        SELECT con_no INTO so_du FROM hoa_don_so_du WHERE tenant_id=NEW.tenant_id AND id=NEW.hoa_don_id;
        IF NEW.so_tien>so_du THEN
            RAISE EXCEPTION 'Khoản thu hoặc giảm vượt công nợ' USING ERRCODE='23514';
        END IF;
    ELSE
        SELECT g.ngay_giao_dich,g.so_tien-coalesce((SELECT sum(r.so_tien) FROM giao_dich_hoc_phi r
                   WHERE r.tenant_id=g.tenant_id AND r.giao_dich_goc=g.id AND r.loai='HOAN'),0)
            INTO ngay_goc,kha_hoan
        FROM giao_dich_hoc_phi g WHERE g.tenant_id=NEW.tenant_id AND g.hoa_don_id=NEW.hoa_don_id
                AND g.id=NEW.giao_dich_goc AND g.loai='THU';
        IF NOT FOUND OR NEW.so_tien>kha_hoan OR NEW.ngay_giao_dich<ngay_goc THEN
            RAISE EXCEPTION 'Khoản hoàn vượt hạn mức hoặc sai phiếu thu gốc' USING ERRCODE='23514';
        END IF;
    END IF;
    IF NEW.phuong_thuc='KHONG_RO' AND NEW.yeu_cau->>'nguon' IS DISTINCT FROM 'DOI_CHIEU_CMP436_LOCAL' THEN
        RAISE EXCEPTION 'Phương thức rỗng chỉ dùng cho nguồn lịch sử đã đối chiếu' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER giao_dich_hoc_phi_invariants BEFORE INSERT ON giao_dich_hoc_phi
    FOR EACH ROW EXECUTE FUNCTION kiem_tra_giao_dich_hoc_phi();
REVOKE EXECUTE ON FUNCTION kiem_tra_giao_dich_hoc_phi() FROM PUBLIC;

