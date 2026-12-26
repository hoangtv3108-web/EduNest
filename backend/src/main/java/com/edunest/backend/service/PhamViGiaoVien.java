package com.edunest.backend.service;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
class PhamViGiaoVien {
    private final JdbcClient jdbc;

    PhamViGiaoVien(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    boolean chiLaGiaoVien() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        return auth instanceof JwtAuthenticationToken
                && auth.getAuthorities().stream().noneMatch(a -> a.getAuthority().equals("ROLE_CENTER_ADMIN"))
                && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_TEACHER"));
    }

    Optional<UUID> taiKhoan() {
        var auth = (JwtAuthenticationToken) SecurityContextHolder.getContext().getAuthentication();
        return jdbc.sql("""
                SELECT id FROM tai_khoan
                WHERE tenant_id = app_tenant_id() AND keycloak_sub = :sub AND vai_tro = 'TEACHER'
                """).param("sub", auth.getToken().getSubject()).query(UUID.class).optional();
    }

    void kiemTraLop(UUID lopId) {
        if (!chiLaGiaoVien()) return;
        boolean duocPhanCong = taiKhoan().map(id -> jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM lop WHERE id = :lop AND giao_vien_id = :id)
                """).param("lop", lopId).param("id", id).query(Boolean.class).single()).orElse(false);
        if (!duocPhanCong) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chưa được phân công lớp học này");
        }
    }

    void kiemTraPhanCong(UUID id) {
        if (id == null) return;
        jdbc.sql("""
                SELECT id FROM tai_khoan
                WHERE id = :id AND tenant_id = app_tenant_id() AND vai_tro = 'TEACHER'
                FOR UPDATE
                """).param("id", id).query(UUID.class).optional()
                .orElseThrow(() -> new IllegalArgumentException("Giáo viên không thuộc trung tâm"));
    }

    Map<UUID, String> tenGiaoVien(Collection<UUID> ids) {
        Map<UUID, String> names = new HashMap<>();
        if (!ids.isEmpty()) {
            jdbc.sql("""
                    SELECT id, ho_ten FROM tai_khoan
                    WHERE tenant_id = app_tenant_id() AND vai_tro = 'TEACHER' AND id IN (:ids)
                    """).param("ids", ids).query(rs -> {
                while (rs.next()) {
                    names.put(rs.getObject("id", UUID.class), rs.getString("ho_ten"));
                }
                return names;
            });
        }
        return names;
    }
}
