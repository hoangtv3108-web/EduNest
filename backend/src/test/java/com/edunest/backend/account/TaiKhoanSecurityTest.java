package com.edunest.backend.account;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.edunest.backend.keycloak.KeycloakAdminClient;
import com.edunest.backend.tenant.TenantContext;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@AutoConfigureMockMvc
class TaiKhoanSecurityTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcClient jdbc;
    @Autowired TransactionTemplate tx;
    @MockitoBean KeycloakAdminClient keycloak;

    @Test
    void foreignAndAdministratorTargetsAreRejectedBeforeAnyIdentityProviderAction() throws Exception {
        UUID a = UUID.randomUUID();
        UUID b = UUID.randomUUID();
        UUID admin = UUID.randomUUID();
        UUID foreign = UUID.randomUUID();
        seed(a, admin, "CENTER_ADMIN", UUID.randomUUID());
        seed(b, foreign, "PARENT", UUID.randomUUID());
        var owner = principal(a, UUID.randomUUID(), "CENTER_ADMIN", Instant.now().minusSeconds(60));
        mvc.perform(post("/api/tai-khoan/{id}/loi-moi", foreign).with(owner)).andExpect(status().isNotFound());
        mvc.perform(put("/api/tai-khoan/{id}/khoa", admin).with(owner)
                .contentType(MediaType.APPLICATION_JSON).content("{\"khoa\":true}")).andExpect(status().isNotFound());
        mvc.perform(get("/api/tai-khoan").with(principal(b, UUID.randomUUID(), "PARENT", Instant.now())))
                .andExpect(status().isForbidden());
        verifyNoInteractions(keycloak);
    }

    @Test
    void lockDeniesAnIssuedTokenAndUnlockDoesNotRestoreIt() throws Exception {
        UUID tenant = UUID.randomUUID();
        UUID row = UUID.randomUUID();
        UUID subject = UUID.randomUUID();
        seed(tenant, row, "TEACHER", subject);
        var owner = principal(tenant, UUID.randomUUID(), "CENTER_ADMIN", Instant.now().minusSeconds(60));
        Instant previous = Instant.now().minusSeconds(30);
        mvc.perform(get("/api/lop").with(principal(tenant, subject, "TEACHER", previous))).andExpect(status().isOk());
        mvc.perform(put("/api/tai-khoan/{id}/khoa", row).with(owner).contentType(MediaType.APPLICATION_JSON)
                .content("{\"khoa\":true}")).andExpect(status().isNoContent());
        mvc.perform(get("/api/lop").with(principal(tenant, subject, "TEACHER", previous))).andExpect(status().isUnauthorized());
        mvc.perform(put("/api/tai-khoan/{id}/khoa", row).with(owner).contentType(MediaType.APPLICATION_JSON)
                .content("{\"khoa\":false}")).andExpect(status().isNoContent());
        mvc.perform(get("/api/lop").with(principal(tenant, subject, "TEACHER", previous))).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/lop").with(principal(tenant, subject, "TEACHER", Instant.now().plusSeconds(3))))
                .andExpect(status().isOk());
    }

    private static JwtRequestPostProcessor principal(UUID tenant, UUID subject, String role, Instant issuedAt) {
        return jwt().jwt(value -> value.subject(subject.toString()).claim("tenant_id", tenant.toString()).issuedAt(issuedAt))
                .authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }

    private void seed(UUID tenant, UUID row, String role, UUID subject) {
        TenantContext.set(tenant);
        try {
            tx.executeWithoutResult(status -> {
                jdbc.sql("INSERT INTO tenant(id, ten_trung_tam) VALUES (:id, 'Test accounts')").param("id", tenant).update();
                jdbc.sql("""
                        INSERT INTO tai_khoan(id, tenant_id, keycloak_sub, email, ho_ten, vai_tro)
                        VALUES (:id, :tenant, :sub, 'test@example.invalid', 'Fixture', :role)
                        """).param("id", row).param("tenant", tenant).param("sub", subject.toString()).param("role", role).update();
            });
        } finally { TenantContext.clear(); }
    }
}
