package com.edunest.backend.account;

import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.keycloak.KeycloakAdminClient;
import com.edunest.backend.tenant.TenantContext;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

@Service
public class QuanLyTaiKhoan {
    private static final String ACCOUNTS = """
            SELECT id, keycloak_sub AS sub, email, ho_ten, vai_tro, bi_khoa
            FROM tai_khoan WHERE tenant_id = app_tenant_id()
            """;
    private static final String SUBJECT = "TAI_KHOAN";
    private static final String EMAIL_ATTEMPT = "YEU_CAU_EMAIL_TAI_KHOAN";

    public enum VaiTro { TEACHER, PARENT }
    public record CapMoi(@NotNull VaiTro vaiTro, @Size(max = 200) String hoTen,
            @Email @Size(max = 254) String email, UUID lopId, @Size(max = 25) List<@NotNull UUID> hocVienIds) {}
    public record LienKet(UUID taiKhoanId, UUID id, String ten) {}
    public record LuaChon(UUID id, String ten, String chiTiet, String email) {}
    public record DanhSach(UUID id, String hoTen, String email, String vaiTro, Boolean daXacMinh,
            Boolean kichHoatKeycloak, boolean biKhoaEduNest, String trangThai, List<LienKet> lienKet) {}
    private record Account(UUID id, String sub, String email, String hoTen, String vaiTro, boolean biKhoa) {}
    private record Parent(UUID id, UUID taiKhoanId, String email, String ten) {}

    private final JdbcClient jdbc;
    private final KeycloakAdminClient keycloak;
    private final NhatKyKiemToanService audit;
    private final TransactionTemplate tx;

    public QuanLyTaiKhoan(JdbcClient jdbc, KeycloakAdminClient keycloak, NhatKyKiemToanService audit,
            PlatformTransactionManager manager) {
        this.jdbc = jdbc;
        this.keycloak = keycloak;
        this.audit = audit;
        this.tx = new TransactionTemplate(manager);
    }

    @Transactional(readOnly = true)
    public List<DanhSach> danhSach() {
        var accounts = jdbc.sql(ACCOUNTS + " ORDER BY ho_ten, id").query(Account.class).list();
        var links = jdbc.sql("""
                SELECT p.tai_khoan_id, h.id, h.ho_ten AS ten
                FROM phu_huynh p JOIN hoc_vien h ON h.phu_huynh_id = p.id AND h.tenant_id = p.tenant_id
                WHERE p.tai_khoan_id IS NOT NULL AND p.tenant_id = app_tenant_id()
                UNION ALL
                SELECT giao_vien_id, id, ten_lop FROM lop WHERE tenant_id = app_tenant_id() AND giao_vien_id IS NOT NULL
                ORDER BY ten, id
                """).query(LienKet.class).list().stream().collect(Collectors.groupingBy(LienKet::taiKhoanId));
        Map<String, KeycloakAdminClient.TrangThai> identity;
        try {
            identity = keycloak.trangThaiTrungTam(TenantContext.get());
        } catch (ResponseStatusException e) {
            identity = Map.of();
        }
        var statuses = identity;
        return accounts.stream().map(row -> {
            var status = statuses.get(row.sub());
            if (status != null && !chuanHoa(row.email()).equals(chuanHoa(status.email()))) status = null;
            String label = row.biKhoa() || (status != null && !status.enabled()) ? "LOCKED"
                    : status == null ? "UNKNOWN" : !status.emailVerified() ? "PENDING" : status.choDatMatKhau() ? "SETUP" : "ACTIVE";
            return new DanhSach(row.id(), row.hoTen(), row.email(), row.vaiTro(),
                    status == null ? null : status.emailVerified(), status == null ? null : status.enabled(),
                    row.biKhoa(), label, links.getOrDefault(row.id(), List.of()));
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<LuaChon> giaoVien() {
        return jdbc.sql("""
                SELECT id, ho_ten AS ten, NULL AS chi_tiet, email FROM tai_khoan
                WHERE tenant_id = app_tenant_id() AND vai_tro = 'TEACHER' AND NOT bi_khoa ORDER BY ho_ten, id
                """).query(LuaChon.class).list();
    }

    @Transactional(readOnly = true)
    public List<LuaChon> hocVienCoNguoiLienHe() {
        return jdbc.sql("""
                SELECT h.id, h.ho_ten AS ten, p.ho_ten AS chi_tiet, p.email FROM hoc_vien h
                JOIN phu_huynh p ON p.id = h.phu_huynh_id AND p.tenant_id = h.tenant_id
                WHERE h.tenant_id = app_tenant_id() AND NOT h.luu_tru AND p.tai_khoan_id IS NULL
                AND nullif(trim(p.email), '') IS NOT NULL ORDER BY h.ho_ten, h.id
                """).query(LuaChon.class).list();
    }

    public UUID cap(CapMoi request) {
        UUID tenant = TenantContext.get();
        UUID[] remote = new UUID[1];
        try {
            return tx.execute(state -> {
                var parents = request.vaiTro() == VaiTro.PARENT ? chaMe(request.hocVienIds()) : List.<Parent>of();
                if (request.vaiTro() == VaiTro.PARENT && request.lopId() != null
                        || request.vaiTro() == VaiTro.TEACHER && request.hocVienIds() != null && !request.hocVienIds().isEmpty())
                    throw loi(HttpStatus.BAD_REQUEST, "Liên kết không phù hợp với vai trò");
                String email = chuanHoa(parents.isEmpty() ? request.email() : parents.getFirst().email());
                String name = parents.isEmpty() ? request.hoTen() : parents.getFirst().ten();
                if (email.isBlank() || !email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+") || name == null || name.isBlank())
                    throw loi(HttpStatus.BAD_REQUEST, "Cần họ tên và địa chỉ email hợp lệ");
                kiemTraChaMe(parents, email, null);
                if (request.lopId() != null) kiemTraLopTrong(request.lopId());
                remote[0] = keycloak.taoTaiKhoanMoi(email, name.trim(), tenant, request.vaiTro().name());
                var id = jdbc.sql("""
                        INSERT INTO tai_khoan(tenant_id, keycloak_sub, email, ho_ten, vai_tro)
                        VALUES (app_tenant_id(), :sub, :email, :name, :role) RETURNING id
                        """).param("sub", remote[0].toString()).param("email", email).param("name", name.trim())
                        .param("role", request.vaiTro().name()).query(UUID.class).single();
                ganChaMe(parents, id);
                if (request.lopId() != null) jdbc.sql("""
                        UPDATE lop SET giao_vien_id = :id WHERE tenant_id = app_tenant_id() AND id = :lop
                        """).param("id", id).param("lop", request.lopId()).update();
                audit.ghi("CAP_TAI_KHOAN", SUBJECT, id, null, Map.of("vaiTro", request.vaiTro()));
                return id;
            });
        } catch (RuntimeException e) {
            if (remote[0] != null) keycloak.xoaNguoiDungNeuCo(remote[0]);
            throw e;
        }
    }

    @Transactional
    public void ganHocVien(UUID id, List<UUID> hocVienIds) {
        var row = taiKhoanQuanLy(id);
        if (!row.vaiTro().equals("PARENT")) throw loi(HttpStatus.CONFLICT, "Chỉ tài khoản phụ huynh liên kết học viên");
        var parents = chaMe(hocVienIds);
        kiemTraChaMe(parents, chuanHoa(row.email()), id);
        ganChaMe(parents, id);
        audit.ghi("LIEN_KET_TAI_KHOAN", SUBJECT, id, null, Map.of("hocVienIds", hocVienIds));
    }

    public void guiEmail(UUID id, boolean datLai) {
        var error = tx.execute(state -> {
            // Serialize per-tenant email reservations across simultaneous requests.
            jdbc.sql("SELECT id FROM tenant WHERE id = app_tenant_id() FOR UPDATE").query(UUID.class).single();
            var row = taiKhoanQuanLy(id);
            if (row.biKhoa() || chuanHoa(row.email()).isBlank())
                throw loi(HttpStatus.CONFLICT, "Tài khoản đã khóa hoặc thiếu email");
            var limited = jdbc.sql("""
                    SELECT count(*) >= 20 OR coalesce(bool_or(doi_tuong_id = :id AND thoi_gian > now() - interval '1 minute'), false)
                    FROM nhat_ky_kiem_toan WHERE tenant_id = app_tenant_id() AND hanh_dong = :event
                    AND thoi_gian > now() - interval '1 day'
                    """).param("id", id).param("event", EMAIL_ATTEMPT).query(Boolean.class).single();
            if (limited) throw loi(HttpStatus.TOO_MANY_REQUESTS, "Đã đạt giới hạn gửi. Hãy đợi trước khi thử lại.");
            audit.ghi(EMAIL_ATTEMPT, SUBJECT, id, null, Map.of("datLaiMatKhau", datLai));
            try {
                keycloak.guiLienKet(UUID.fromString(row.sub()), TenantContext.get(), row.email(), datLai);
                audit.ghi("KEYCLOAK_TIEP_NHAN_EMAIL", SUBJECT, id, null, Map.of("datLaiMatKhau", datLai));
                return null;
            } catch (ResponseStatusException e) {
                return e;
            }
        });
        if (error != null) throw error;
    }

    public void doiKhoa(UUID id, boolean khoa) {
        var error = tx.execute(state -> {
            var row = taiKhoanQuanLy(id);
            if (khoa && !row.biKhoa()) {
                jdbc.sql("UPDATE tai_khoan SET bi_khoa = true, khoa_lan_cuoi = now() WHERE id = :id")
                        .param("id", id).update();
                audit.ghi("KHOA_TAI_KHOAN", SUBJECT, id, null, Map.of("biKhoa", true));
            }
            try {
                keycloak.doiKichHoat(UUID.fromString(row.sub()), TenantContext.get(), !khoa);
            } catch (ResponseStatusException e) {
                return khoa ? loi(HttpStatus.BAD_GATEWAY, "EduNest đã khóa truy cập. Đồng bộ Keycloak chưa thành công. Hãy thử khóa lại.") : e;
            }
            if (!khoa && row.biKhoa()) {
                jdbc.sql("UPDATE tai_khoan SET bi_khoa = false WHERE id = :id").param("id", id).update();
                audit.ghi("MO_KHOA_TAI_KHOAN", SUBJECT, id, null, Map.of("biKhoa", false));
            }
            return null;
        });
        if (error != null) throw error;
    }

    private Account taiKhoanQuanLy(UUID id) {
        return jdbc.sql(ACCOUNTS + " AND id = :id AND vai_tro IN ('TEACHER', 'PARENT') FOR UPDATE")
                .param("id", id).query(Account.class).optional()
                .orElseThrow(() -> loi(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản có thể quản lý"));
    }

    private List<Parent> chaMe(List<UUID> ids) {
        if (ids == null || ids.isEmpty()) throw loi(HttpStatus.BAD_REQUEST, "Chọn học viên có email phụ huynh");
        var parents = jdbc.sql("""
                SELECT p.id, p.tai_khoan_id, p.email, p.ho_ten AS ten FROM phu_huynh p
                WHERE p.tenant_id = app_tenant_id() AND p.id IN (SELECT phu_huynh_id FROM hoc_vien
                    WHERE tenant_id = app_tenant_id() AND NOT luu_tru AND id IN (:ids))
                ORDER BY p.id FOR UPDATE
                """).param("ids", ids).query(Parent.class).list();
        var count = jdbc.sql("""
                SELECT count(*) FROM hoc_vien WHERE tenant_id = app_tenant_id() AND NOT luu_tru
                AND id IN (:ids) AND phu_huynh_id IN (:parents)
                """);
        if (parents.isEmpty() || count.param("ids", ids).param("parents", parents.stream().map(Parent::id).toList())
                .query(Long.class).single() != ids.stream().distinct().count())
            throw loi(HttpStatus.NOT_FOUND, "Có học viên hoặc phụ huynh không thuộc phạm vi quản lý");
        return parents;
    }

    private void kiemTraChaMe(List<Parent> parents, String email, UUID id) {
        if (parents.stream().anyMatch(p -> email.isBlank() || !email.equals(chuanHoa(p.email()))
                || (p.taiKhoanId() != null && !p.taiKhoanId().equals(id))))
            throw loi(HttpStatus.CONFLICT, "Học viên phải có cùng email phụ huynh và hồ sơ chưa được gán cho tài khoản khác");
    }

    private void ganChaMe(List<Parent> parents, UUID id) {
        if (!parents.isEmpty()) jdbc.sql("UPDATE phu_huynh SET tai_khoan_id = :id WHERE id IN (:parents)")
                .param("id", id).param("parents", parents.stream().map(Parent::id).toList()).update();
    }

    private void kiemTraLopTrong(UUID id) {
        jdbc.sql("SELECT id FROM lop WHERE id = :id AND giao_vien_id IS NULL AND trang_thai = 'DANG_MO' FOR UPDATE")
                .param("id", id).query(UUID.class).optional()
                .orElseThrow(() -> loi(HttpStatus.CONFLICT, "Lớp không còn khả dụng để phân công"));
    }

    private static String chuanHoa(String email) {
        return email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
    }

    private static ResponseStatusException loi(HttpStatus code, String detail) {
        return new ResponseStatusException(code, detail);
    }
}
