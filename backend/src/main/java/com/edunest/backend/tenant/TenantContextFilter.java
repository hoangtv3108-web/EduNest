package com.edunest.backend.tenant;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Chạy ngay sau khi Spring Security đã xác thực JWT: lấy claim "tenant_id" đưa vào TenantContext.
 * Không phải @Component: được đăng ký thủ công trong SecurityConfig để chỉ chạy một lần, đúng vị trí.
 */
public class TenantContextFilter extends OncePerRequestFilter {
    private final JdbcClient jdbc;
    private final TransactionTemplate tx;

    public TenantContextFilter(JdbcClient jdbc, PlatformTransactionManager manager) {
        this.jdbc = jdbc;
        this.tx = new TransactionTemplate(manager);
        tx.setReadOnly(true);
    }


    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        TenantContext.clear();
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth instanceof JwtAuthenticationToken jwtAuth) {
                Object claim = jwtAuth.getToken().getClaims().get("tenant_id");
                UUID tenantId = parse(claim);
                if (tenantId == null) {
                    // Token hợp lệ nhưng không thuộc trung tâm nào: từ chối, không để chạy tiếp.
                    response.sendError(HttpServletResponse.SC_FORBIDDEN, "Token không có tenant_id hợp lệ");
                    return;
                }
                TenantContext.set(tenantId);
                if (request.getRequestURI().startsWith(request.getContextPath() + "/api/") && biKhoa(jwtAuth)) {
                    response.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Phiên của tài khoản đã bị thu hồi");
                    return;
                }
            }
            chain.doFilter(request, response);
        } finally {
            TenantContext.clear(); // bắt buộc: luồng được tái sử dụng cho request khác
        }
    }

    private boolean biKhoa(JwtAuthenticationToken auth) {
        if (auth.getAuthorities().stream().noneMatch(role ->
                role.getAuthority().equals("ROLE_TEACHER") || role.getAuthority().equals("ROLE_PARENT"))) return false;
        Instant issuedAt = auth.getToken().getIssuedAt();
        return Boolean.TRUE.equals(tx.execute(status -> jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM tai_khoan
                    WHERE tenant_id = app_tenant_id() AND keycloak_sub = :sub
                    AND (bi_khoa OR khoa_lan_cuoi >= to_timestamp(:iat)))
                """).param("sub", auth.getToken().getSubject())
                .param("iat", issuedAt == null ? 0L : issuedAt.getEpochSecond()).query(Boolean.class).single()));
    }

    private static UUID parse(Object claim) {
        if (!(claim instanceof String value) || value.length() != 36) {
            return null;
        }
        try {
            UUID id = UUID.fromString(value);
            return id.toString().equalsIgnoreCase(value) ? id : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
