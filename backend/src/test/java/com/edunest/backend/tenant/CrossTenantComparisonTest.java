package com.edunest.backend.tenant;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * So sánh CH1: cùng một bộ kịch bản truy cập chéo, chạy trên hai cấu hình.
 * - CHI_LOC_UNG_DUNG: bảng KHÔNG có RLS, mã ứng dụng "quên" lọc theo tenant
 * (lỗi lọc cố tình).
 * - RLS: bảng có RLS (dùng đúng thủ tục enable_tenant_rls của dự án), mã ứng
 * dụng vẫn "quên" lọc.
 * Dùng hai bảng thử riêng (kt_ho_so_*) nên không đụng tới dữ liệu thật. Kết quả
 * ghi ra
 * target/bao-cao-cach-ly.md để làm bằng chứng cho Bảng 3.3.
 */
@SpringBootTest
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class CrossTenantComparisonTest {

    private static final String BANG_APP = "kt_ho_so_app";
    private static final String BANG_RLS = "kt_ho_so_rls";

    @Autowired
    private JdbcTemplate jdbc; // kết nối edunest_app (chịu RLS)
    @Autowired
    private TransactionTemplate tx;
    @Value("${spring.datasource.url}")
    private String url;
    @Value("${EDUNEST_CH1_CONTROL_URL:}")
    private String controlUrl;
    @Value("${spring.datasource.username}")
    private String appUser;
    @Value("${spring.datasource.password}")
    private String appPassword;
    @Value("${spring.flyway.user}")
    private String ownerUser;
    @Value("${spring.flyway.password}")
    private String ownerPassword;

    private Arm control;
    private Arm rls;

    private record Arm(String table, JdbcTemplate owner, JdbcTemplate jdbc, TransactionTemplate tx,
            boolean explicitLocalContext) {}
    private final UUID tenantA = UUID.randomUUID();
    private final UUID tenantB = UUID.randomUUID();
    private final UUID idA = UUID.randomUUID();
    private final UUID idB = UUID.randomUUID();

    private record KichBan(String ten, java.util.function.Function<Arm, Boolean> chay) {
    }

    @BeforeAll
    void taoBangThu() {
        JdbcTemplate standardOwner = ownerFor(url);
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        rls = new Arm(BANG_RLS + "_" + suffix, standardOwner, jdbc, tx, false);
        if (controlUrl.isBlank()) {
            control = new Arm(BANG_APP + "_" + suffix, standardOwner, jdbc, tx, false);
        } else {
            var source = new DriverManagerDataSource(controlUrl, appUser, appPassword);
            control = new Arm(BANG_APP + "_" + suffix, ownerFor(controlUrl), new JdbcTemplate(source),
                    new TransactionTemplate(new DataSourceTransactionManager(source)), true);
        }
        for (Arm arm : List.of(control, rls)) {
            arm.owner().execute("CREATE TABLE " + arm.table()
                    + " (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id UUID NOT NULL, ten TEXT NOT NULL)");
        }
        standardOwner.execute("CALL enable_tenant_rls('" + rls.table() + "', 'tenant_id')");
    }

    private JdbcTemplate ownerFor(String dbUrl) {
        return new JdbcTemplate(new DriverManagerDataSource(dbUrl, ownerUser, ownerPassword));
    }

    @AfterAll
    void xoaBangThu() {
        for (Arm arm : new Arm[] {control, rls}) {
            if (arm != null) arm.owner().execute("DROP TABLE IF EXISTS " + arm.table());
        }
        TenantContext.clear();
    }

    @Test
    @DisplayName("CH1/H1: RLS chặn 100% kịch bản truy cập chéo; chỉ lọc ở ứng dụng (có lỗi lọc) thì có kịch bản lọt")
    void soSanhChiLocUngDungVoiRls() throws Exception {
        List<KichBan> kichBan = List.of(
                new KichBan("K1 Đọc không có WHERE tenant_id",
                        arm -> thu(arm, tenantA,
                                () -> arm.jdbc().queryForList("SELECT tenant_id FROM " + arm.table(), UUID.class).contains(tenantB))),
                new KichBan("K2 Đọc theo tenant_id do client gửi (= B)", arm -> thu(arm, tenantA, () -> !arm.jdbc().queryForList(
                        "SELECT id FROM " + arm.table() + " WHERE tenant_id = ?", UUID.class, tenantB).isEmpty())),
                new KichBan("K3 Đọc hàng của B theo id (IDOR)", arm -> thu(arm, tenantA, () -> !arm.jdbc().queryForList(
                        "SELECT id FROM " + arm.table() + " WHERE id = ?", UUID.class, idB).isEmpty())),
                new KichBan("K4 INSERT với tenant_id của B", arm -> thu(arm, tenantA, () -> {
                    try {
                        arm.jdbc().update("INSERT INTO " + arm.table() + " (tenant_id, ten) VALUES (?, 'hack')", tenantB);
                        return true; // ghi được vào dữ liệu của B
                    } catch (DataAccessException e) {
                        return false; // bị chặn (WITH CHECK)
                    }
                })),
                new KichBan("K5 UPDATE hàng của B",
                        arm -> thu(arm, tenantA,
                                () -> arm.jdbc().update("UPDATE " + arm.table() + " SET ten = 'bi sua' WHERE id = ?", idB) > 0)),
                new KichBan("K6 DELETE hàng của B",
                        arm -> thu(arm, tenantA, () -> arm.jdbc().update("DELETE FROM " + arm.table() + " WHERE id = ?", idB) > 0)),
                new KichBan("K7 Không có tenant trong ngữ cảnh (fail-closed)",
                        arm -> thu(arm, null, () -> arm.jdbc().queryForObject("SELECT count(*) FROM " + arm.table(), Integer.class) > 0)),
                new KichBan("K8 Thống kê count(*) khi là A (chỉ được thấy 1 hàng)",
                        arm -> thu(arm, tenantA, () -> arm.jdbc().queryForObject("SELECT count(*) FROM " + arm.table(), Integer.class) > 1)));

        for (Arm arm : List.of(control, rls)) {
            datLaiDuLieu(arm);
            assertThat(thu(arm, tenantA, () -> arm.jdbc().queryForList(
                    "SELECT tenant_id FROM " + arm.table() + " WHERE tenant_id = ?", UUID.class, tenantA)
                    .equals(List.of(tenantA)))).isTrue();
            assertThat(thu(arm, tenantA, () -> arm.jdbc().update(
                    "UPDATE " + arm.table() + " SET ten = ? WHERE tenant_id = ? AND id = ?",
                    "Fixture", tenantA, idB) == 0)).isTrue();
        }

        Map<String, boolean[]> ketQua = new LinkedHashMap<>();
        int lotUngDung = 0;
        int lotRls = 0;
        for (KichBan kb : kichBan) {
            datLaiDuLieu(control);
            boolean lotApp = kb.chay().apply(control);
            datLaiDuLieu(rls);
            boolean lotRlsKb = kb.chay().apply(rls);
            ketQua.put(kb.ten(), new boolean[] { lotApp, lotRlsKb });
            if (lotApp)
                lotUngDung++;
            if (lotRlsKb)
                lotRls++;
        }

        String baoCao = dungBaoCao(ketQua, kichBan.size(), lotUngDung, lotRls)
                + "\nCấu hình: " + (controlUrl.isBlank() ? "hai bảng thử riêng" : "hai database kiểm thử")
                + ". Hai đối chứng có lọc đúng đạt ở cả hai cấu hình.\n";
        System.out.println(baoCao);
        Files.writeString(Path.of("target", "bao-cao-cach-ly.md"), baoCao);

        assertThat(lotRls).as("H1: với RLS, số kịch bản lọt phải là 0").isZero();
        assertThat(lotUngDung).as("H1: chỉ lọc ở ứng dụng và có lỗi lọc thì phải có kịch bản lọt").isPositive();
    }

    /**
     * Chạy thử trong một transaction rồi luôn rollback; trả về true nếu kịch bản
     * "lọt".
     */
    private boolean thu(Arm arm, UUID tenant, Supplier<Boolean> thaoTac) {
        try {
            if (tenant == null)
                TenantContext.clear();
            else
                TenantContext.set(tenant);
            return Boolean.TRUE.equals(arm.tx().execute(status -> {
                try {
                    bindLocalContext(arm, tenant);
                    return thaoTac.get();
                } finally {
                    status.setRollbackOnly();
                }
            }));
        } finally {
            TenantContext.clear();
        }
    }

    /**
     * Xoá sạch rồi nạp lại mỗi trung tâm một hàng (nạp qua kết nối ứng dụng nên
     * cũng đi qua RLS).
     */
    private void datLaiDuLieu(Arm arm) {
        arm.owner().execute("TRUNCATE " + arm.table());
        nap(arm, tenantA, idA, "Hồ sơ của A");
        nap(arm, tenantB, idB, "Hồ sơ của B");
    }

    private void nap(Arm arm, UUID tenant, UUID id, String ten) {
        try {
            TenantContext.set(tenant);
            arm.tx().executeWithoutResult(status -> {
                bindLocalContext(arm, tenant);
                arm.jdbc().update("INSERT INTO " + arm.table()
                        + " (id, tenant_id, ten) VALUES (?, ?, ?)", id, tenant, ten);
            });
        } finally {
            TenantContext.clear();
        }
    }

    private void bindLocalContext(Arm arm, UUID tenant) {
        if (arm.explicitLocalContext()) {
            arm.jdbc().queryForObject("SELECT set_config('app.tenant_id', ?, true)", String.class,
                    tenant == null ? "" : tenant.toString());
        }
    }

    private static String dungBaoCao(Map<String, boolean[]> ketQua, int tong, int lotApp, int lotRls) {
        List<String> dong = new ArrayList<>();
        dong.add("# Kết quả kiểm thử cách ly dữ liệu (CH1)\n");
        dong.add("| Kịch bản | Chỉ lọc ở ứng dụng (có lỗi lọc) | RLS |");
        dong.add("|---|---|---|");
        ketQua.forEach((ten, kq) -> dong
                .add("| " + ten + " | " + (kq[0] ? "LỌT" : "chặn") + " | " + (kq[1] ? "LỌT" : "chặn") + " |"));
        dong.add("| **Số kịch bản lọt** | **" + lotApp + "/" + tong + "** | **" + lotRls + "/" + tong + "** |");
        return String.join("\n", dong) + "\n";
    }
}