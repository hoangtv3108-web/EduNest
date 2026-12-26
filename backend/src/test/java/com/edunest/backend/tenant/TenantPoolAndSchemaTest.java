package com.edunest.backend.tenant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.sql.SQLException;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest(properties = "spring.datasource.hikari.maximum-pool-size=1")
class TenantPoolAndSchemaTest {

    @Autowired JdbcTemplate jdbc;
    @Autowired TransactionTemplate tx;
    @Autowired TenantLister lister;

    record ConnectionScope(int pid, UUID tenant, String systemJob) {}

    @Test
    void reusesPhysicalConnectionAcrossCommitRollbackAndSystemList() {
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        ConnectionScope a = inTenant(first, () -> {
            jdbc.queryForObject("SELECT set_config('app.system_job', 'fixture', true)", String.class);
            return scope();
        });
        assertThat(a.tenant()).isEqualTo(first);
        assertThat(a.systemJob()).isEqualTo("fixture");
        assertThrows(IllegalStateException.class, () -> inTenant(second, () -> {
            assertThat(scope()).isEqualTo(new ConnectionScope(a.pid(), second, ""));
            throw new IllegalStateException("synthetic rollback");
        }));
        assertThat(inTenant(null, this::scope)).isEqualTo(new ConnectionScope(a.pid(), null, ""));
        lister.layTenantDangHoatDong();
        assertThat(inTenant(null, this::scope)).isEqualTo(new ConnectionScope(a.pid(), null, ""));
        assertThat(inTenant(second, this::scope)).isEqualTo(new ConnectionScope(a.pid(), second, ""));
    }

    @Test
    void runtimeRoleHasNoSchemaOrPolicyAdministration() {
        inTenant(null, () -> {
            assertThat(jdbc.queryForObject("""
                    SELECT NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb
                    FROM pg_roles WHERE rolname = current_user
                    """, Boolean.class)).isTrue();
            assertThat(jdbc.queryForObject("""
                    SELECT has_schema_privilege(current_user, 'public', 'CREATE')
                        OR has_function_privilege(current_user, 'enable_tenant_rls(regclass,text)', 'EXECUTE')
                        OR has_table_privilege(current_user, 'nhat_ky_kiem_toan', 'UPDATE')
                        OR has_table_privilege(current_user, 'nhat_ky_kiem_toan', 'DELETE')
                        OR has_table_privilege(current_user, 'nhat_ky_kiem_toan', 'TRUNCATE')
                    """, Boolean.class)).isFalse();
            assertThat(jdbc.queryForObject("""
                    SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                    WHERE n.nspname = 'public' AND c.relrowsecurity AND c.relforcerowsecurity AND c.relname IN
                    ('tenant','tai_khoan','phu_huynh','hoc_vien','lop','buoi_hoc','ghi_danh','diem_danh',
                     'hoa_don_hoc_phi','lich_su_nhac_no','nhat_ky_kiem_toan','bien_nhan_nhap_excel')
                    """, Integer.class)).isEqualTo(12);
            return null;
        });
    }

    @Test
    void relationshipConstraintRejectsUnrelatedTenantWithoutCreatingStudent() {
        UUID a = UUID.randomUUID();
        UUID b = UUID.randomUUID();
        UUID parent = UUID.randomUUID();
        try {
            inTenant(a, () -> insertTenant(a));
            inTenant(b, () -> {
                insertTenant(b);
                return jdbc.update("INSERT INTO phu_huynh(id, tenant_id, ho_ten) VALUES (?, ?, 'Fixture')", parent, b);
            });
            var error = assertThrows(DataIntegrityViolationException.class, () ->
                    inTenant(a, () -> jdbc.update("""
                            INSERT INTO hoc_vien(tenant_id, phu_huynh_id, ho_ten) VALUES (?, ?, 'Fixture')
                            """, a, parent)));
            assertThat(error.getMostSpecificCause()).isInstanceOfSatisfying(SQLException.class,
                    sql -> assertThat(sql.getSQLState()).isEqualTo("23503"));
            assertThat(inTenant(a, () -> jdbc.queryForObject("SELECT count(*) FROM hoc_vien", Integer.class))).isZero();
            assertThat(inTenant(b, () -> jdbc.queryForObject("SELECT count(*) FROM phu_huynh", Integer.class))).isEqualTo(1);
        } finally {
            for (UUID id : new UUID[] {a, b}) {
                inTenant(id, () -> jdbc.update("DELETE FROM tenant WHERE id = ?", id));
            }
        }
    }

    private int insertTenant(UUID id) {
        return jdbc.update("INSERT INTO tenant(id, ten_trung_tam) VALUES (?, 'Fixture cô lập')", id);
    }

    private ConnectionScope scope() {
        return jdbc.queryForObject("SELECT pg_backend_pid(), app_tenant_id(), current_setting('app.system_job', true)",
                (result, row) -> new ConnectionScope(result.getInt(1), result.getObject(2, UUID.class), result.getString(3)));
    }

    private <T> T inTenant(UUID tenant, Supplier<T> request) {
        TenantContext.set(tenant);
        try {
            return tx.execute(status -> request.get());
        } finally {
            TenantContext.clear();
        }
    }
}

