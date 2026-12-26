package com.edunest.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.edunest.backend.service.LichSignatureService.*;
import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.util.ThoiGianVN;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@AutoConfigureMockMvc
class LichSignatureAcceptanceTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired TransactionTemplate tx;

    private final UUID tenant = UUID.randomUUID();
    private final UUID secondTenant = UUID.randomUUID();
    private final UUID admin = UUID.randomUUID();
    private final UUID teacher = UUID.randomUUID();
    private final UUID parent = UUID.randomUUID();
    private final UUID pupil = UUID.randomUUID();
    private final UUID classA = UUID.randomUUID();
    private final UUID classB = UUID.randomUUID();
    private final UUID foreignClass = UUID.randomUUID();
    private final UUID enrollment = UUID.randomUUID();
    private final LocalDate monday = ThoiGianVN.homNay().with(TemporalAdjusters.next(DayOfWeek.MONDAY));
    private final LocalTime start = LocalTime.of(17, 45);
    private final LocalTime end = LocalTime.of(19, 15);

    @BeforeEach
    void seed() {
        inTenant(tenant, () -> {
            jdbc.update("INSERT INTO tenant(id,ten_trung_tam) VALUES (?, 'Lịch kiểm thử A')", tenant);
            account(teacher, "TEACHER");
            account(parent, "PARENT");
            course(tenant, classA, teacher);
            course(tenant, classB, teacher);
            UUID contact = UUID.randomUUID();
            jdbc.update("INSERT INTO phu_huynh(id,tenant_id,ho_ten,tai_khoan_id) VALUES (?,?,'Phụ huynh',?)",
                    contact, tenant, parent);
            jdbc.update("INSERT INTO hoc_vien(id,tenant_id,phu_huynh_id,ho_ten) VALUES (?,?,?,'Học viên liên kết')",
                    pupil, tenant, contact);
            jdbc.update("INSERT INTO ghi_danh(id,tenant_id,hoc_vien_id,lop_id,ngay_bat_dau) VALUES (?,?,?,?,?)",
                    enrollment, tenant, pupil, classA, monday.minusDays(2));
        });
        inTenant(secondTenant, () -> {
            jdbc.update("INSERT INTO tenant(id,ten_trung_tam) VALUES (?, 'Lịch kiểm thử B')", secondTenant);
            course(secondTenant, foreignClass, null);
        });
    }

    @AfterEach
    void cleanup() {
        for (UUID center : List.of(tenant, secondTenant)) {
            inTenant(center, () -> {
                jdbc.update("DELETE FROM buoi_hoc WHERE tenant_id=?", center);
                jdbc.update("DELETE FROM lich_co_dinh WHERE tenant_id=?", center);
                jdbc.update("DELETE FROM tenant WHERE id=?", center);
            });
        }
    }

    @Test
    void previewShowsEachDayAndExplicitSkipRejectsStaleData() throws Exception {
        LocalDate first = LocalDate.of(2027, 1, 4);
        if (first.isBefore(monday.minusDays(7))) first = monday;
        LocalDate last = first.plusWeeks(12).plusDays(2);
        Pattern pattern = new Pattern(classA, first, last, List.of(new Slot(1, start, end),
                new Slot(3, LocalTime.of(18, 0), LocalTime.of(19, 30))));
        Preview empty = preview(pattern);
        assertThat(empty.buoi()).hasSize(26).allMatch(item -> item.trangThai().equals("READY"));
        LocalDate clash = first.plusDays(16);
        inTenant(tenant, () -> insert(classB, clash, LocalTime.of(17, 30), LocalTime.of(18, 15)));
        var submit = mvc.perform(post("/api/lich/dinh-ky").with(admin())
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(commit(pattern, empty, true))));
        submit.andExpect(status().isConflict()).andExpect(jsonPath("$.preview.buoi[5].trangThai").value("TEACHER"));
        Preview refreshed = preview(pattern);
        mvc.perform(post("/api/lich/dinh-ky").with(admin()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(commit(pattern, refreshed, false)))).andExpect(status().isConflict());
        var request = commit(pattern, refreshed, true);
        for (int i = 0; i < 2; i++) {
            mvc.perform(post("/api/lich/dinh-ky").with(admin()).contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsBytes(request))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.daTao").value(25)).andExpect(jsonPath("$.boQua").value(1));
        }
        inTenant(tenant, () -> assertThat(jdbc.queryForObject(
                "SELECT count(*) FROM buoi_hoc WHERE lop_id=?", Integer.class, classA)).isEqualTo(25));
        inTenant(secondTenant, () -> assertThat(jdbc.queryForObject(
                "SELECT count(*) FROM lich_co_dinh", Integer.class)).isZero());
    }

    @Test
    void concurrentCommitsSerializeAndAdjacentTimesRemainValid() throws Exception {
        Pattern pattern = single(classA, monday, start, end);
        Preview p = preview(pattern);
        Commit same = commit(pattern, p, false);
        assertThat(race("/api/lich/dinh-ky", same, same)).containsExactly(200, 200);
        Pattern adjacent = single(classA, monday, end, end.plusHours(1));
        Preview adjacentPreview = preview(adjacent);
        assertThat(adjacentPreview.buoi().getFirst().trangThai()).isEqualTo("READY");
        assertThat(race("/api/lich/dinh-ky", commit(adjacent, adjacentPreview, false), commit(adjacent, adjacentPreview, false)))
                .containsExactlyInAnyOrder(200, 409);
        assertThat(preview(pattern).buoi().getFirst().trangThai()).isEqualTo("CLASS");
        assertThat(preview(single(classB, monday, start, end)).buoi().getFirst().trangThai()).isEqualTo("TEACHER");
        Pattern independent = single(foreignClass, monday, start, end);
        byte[] body = json.writeValueAsBytes(independent);
        mvc.perform(post("/api/lich/dinh-ky/xem-truoc").with(admin()).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/lich/dinh-ky/xem-truoc").with(as(admin, "CENTER_ADMIN", secondTenant))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk())
                .andExpect(jsonPath("$.buoi[0].trangThai").value("READY"));
    }

    @Test
    void cancellationMakeupAuthorizationAuditAndAttendance() throws Exception {
        UUID source = insertFixture(classA, monday, start, end);
        mvc.perform(post("/api/lich/buoi/{id}/huy", source).with(as(teacher, "TEACHER", tenant))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(new Cancel(0, "Nội bộ"))))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/lich/buoi/{id}", source).with(as(admin, "CENTER_ADMIN", secondTenant)))
                .andExpect(status().isNotFound());
        cancel(source, 0);
        mvc.perform(get("/api/diem-danh/buoi-hoc/{id}", source).with(as(teacher, "TEACHER", tenant)))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/lop/{id}/buoi-hoc", classA).with(as(teacher, "TEACHER", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].trangThai").value("CANCELLED"))
                .andExpect(jsonPath("$[0].lyDoHuy").doesNotExist());
        mvc.perform(get("/api/phu-huynh/lich").param("tu", monday.toString()).param("den", monday.plusDays(5).toString())
                .with(as(parent, "PARENT", tenant))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].hocVienId").value(pupil.toString()))
                .andExpect(jsonPath("$[0].trangThai").value("CANCELLED"))
                .andExpect(jsonPath("$[0].lyDoHuy").doesNotExist());
        mvc.perform(get("/api/phu-huynh/lich").param("tu", monday.toString()).param("den", monday.plusDays(5).toString())
                .with(as(UUID.randomUUID(), "PARENT", tenant))).andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        Change time = new Change(1, monday, start, end);
        assertThat(race("/api/lich/buoi/" + source + "/hoc-bu", time, time)).containsExactlyInAnyOrder(200, 409);
        UUID makeup = UUID.fromString(read(mvc.perform(get("/api/lich/buoi/{id}", source).with(admin()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray()).get("buoiBuId").asText());
        pending(monday, 0);
        mvc.perform(get("/api/lich/can-hoc-bu").with(admin()).param("tu", monday.toString())
                .param("den", monday.toString()).param("caDaXep", "true"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].buoiBuId").value(makeup.toString()));
        cancel(makeup, 0);
        pending(monday, 1);
        JsonNode replacement = read(mvc.perform(post("/api/lich/buoi/{id}/hoc-bu", source).with(admin())
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(time)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray());
        var body = Map.of("buoiHocId", replacement.get("id").asText(), "danhSach",
                List.of(Map.of("hocVienId", pupil, "trangThai", "CO_MAT")));
        mvc.perform(post("/api/diem-danh").with(as(teacher, "TEACHER", tenant)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(body))).andExpect(status().isOk());
        mvc.perform(post("/api/hoa-don/tinh-hoc-phi").with(admin()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(Map.of("lopId", classA, "kyHocPhi", "Buổi bù kiểm thử", "hanDong", monday))))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].soBuoi").value(1));
        inTenant(tenant, () -> assertThat(jdbc.queryForObject(
                "SELECT count(*) FROM nhat_ky_kiem_toan WHERE hanh_dong IN ('HUY_BUOI_HOC','XEP_HOC_BU')",
                Integer.class)).isGreaterThanOrEqualTo(4));
    }

    @Test
    void editPreservesCancelledAttendedBilledAndManualSessions() throws Exception {
        Pattern original = new Pattern(classA, monday, monday.plusWeeks(9),
                List.of(new Slot(1, start, end)));
        var first = commit(original, preview(original), false);
        mvc.perform(post("/api/lich/dinh-ky").with(admin()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(first))).andExpect(status().isOk());
        List<UUID> sessions = new java.util.ArrayList<>();
        inTenant(tenant, () -> sessions.addAll(jdbc.queryForList(
                "SELECT id FROM buoi_hoc WHERE lop_id=? ORDER BY ngay_hoc", UUID.class, classA)));
        cancel(sessions.get(2), 0);
        inTenant(tenant, () -> {
            jdbc.update("INSERT INTO diem_danh(tenant_id,buoi_hoc_id,hoc_vien_id,trang_thai) VALUES (?,?,?,'CO_MAT')",
                    tenant, sessions.get(3), pupil);
            var dueDate = monday.plusWeeks(5);
            jdbc.update("""
                    INSERT INTO hoa_don_hoc_phi(tenant_id,ghi_danh_id,ky_hoc_phi,so_tien,so_buoi,han_dong)
                    VALUES (?,?,?,120000,1,?)
                    """, tenant, enrollment, dueDate.toString().substring(0, 7), dueDate);
        });
        UUID manual = insertFixture(classA, monday.plusWeeks(8).plusDays(1), start, end);
        mvc.perform(post("/api/lich/buoi/{id}/huy", sessions.get(5)).with(admin()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(new Cancel(0, "Kỳ đã lập hóa đơn")))).andExpect(status().isConflict());
        Pattern revised = new Pattern(classA, monday.plusWeeks(1), monday.plusWeeks(9),
                List.of(new Slot(1, LocalTime.of(19, 30), LocalTime.of(20, 30))));
        Preview plan = json.readValue(mvc.perform(post("/api/lich/dinh-ky/xem-truoc").param("quyTac", first.requestId().toString())
                .with(admin()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(revised)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray(), Preview.class);
        assertThat(plan.baoToan()).contains(sessions.get(2), sessions.get(3), sessions.get(5));
        assertThat(plan.seThay()).doesNotContain(sessions.getFirst(), manual);
        mvc.perform(put("/api/lich/dinh-ky/{id}", first.requestId()).with(admin()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(new Commit(UUID.randomUUID(), 1, revised, plan, true))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.phien").value(2));
        inTenant(tenant, () -> {
            assertThat(jdbc.queryForObject("SELECT trang_thai FROM buoi_hoc WHERE id=?", String.class, manual)).isEqualTo("ACTIVE");
            assertThat(jdbc.queryForObject("SELECT trang_thai FROM buoi_hoc WHERE id=?", String.class, sessions.get(2))).isEqualTo("CANCELLED");
            assertThat(jdbc.queryForObject("SELECT count(*) FROM hoa_don_hoc_phi WHERE ghi_danh_id=? AND so_tien=120000",
                    Integer.class, enrollment)).isEqualTo(1);
        });
    }

    @Test
    void editingOtherDatesKeepsExistingSessionWhenNewTimeConflicts() throws Exception {
        Pattern original = new Pattern(classA, monday, monday.plusWeeks(1), List.of(new Slot(1, start, end)));
        var first = commit(original, preview(original), false);
        mvc.perform(post("/api/lich/dinh-ky").with(admin()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(first))).andExpect(status().isOk());
        UUID occupied = insertFixture(classB, monday, end, end.plusHours(1));
        var moved = new Pattern(classA, monday, monday.plusWeeks(1), List.of(new Slot(1, end, end.plusHours(1))));
        Preview plan = json.readValue(mvc.perform(post("/api/lich/dinh-ky/xem-truoc")
                        .param("quyTac", first.requestId().toString()).with(admin())
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(moved)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray(), Preview.class);
        assertThat(plan.buoi().getFirst().buoiTrungId()).isEqualTo(occupied);
        assertThat(plan.baoToan()).hasSize(1);
        assertThat(plan.seThay()).hasSize(1);
        mvc.perform(put("/api/lich/dinh-ky/{id}", first.requestId()).with(admin()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(new Commit(UUID.randomUUID(), 1, moved, plan, true))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.daThay").value(1));
        inTenant(tenant, () -> assertThat(jdbc.queryForObject(
                "SELECT gio_bat_dau FROM buoi_hoc WHERE lop_id=? AND ngay_hoc=? AND trang_thai='ACTIVE'",
                LocalTime.class, classA, monday)).isEqualTo(start));
    }

    private List<Integer> race(String path, Object a, Object b) throws Exception {
        var start = new CountDownLatch(1);
        try (var tasks = Executors.newFixedThreadPool(2)) {
            var one = tasks.submit(() -> send(path, a, start));
            var two = tasks.submit(() -> send(path, b, start));
            start.countDown();
            return List.of(one.get(15, TimeUnit.SECONDS), two.get(15, TimeUnit.SECONDS));
        }
    }

    private int send(String path, Object request, CountDownLatch start) throws Exception {
        if (!start.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("Race did not start");
        return mvc.perform(post(path).with(admin()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(request))).andReturn().getResponse().getStatus();
    }

    private void pending(LocalDate date, int count) throws Exception {
        mvc.perform(get("/api/lich/can-hoc-bu").with(admin()).param("tu", date.toString()).param("den", date.toString()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(count));
    }

    private void cancel(UUID id, int version) throws Exception {
        mvc.perform(post("/api/lich/buoi/{id}/huy", id).with(admin()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(new Cancel(version, "Lý do kiểm thử")))).andExpect(status().isOk());
    }

    private Commit commit(Pattern pattern, Preview preview, boolean skip) {
        return new Commit(UUID.randomUUID(), null, pattern, preview, skip);
    }

    private Pattern single(UUID course, LocalDate day, LocalTime start, LocalTime end) {
        return new Pattern(course, day, day, List.of(new Slot(day.getDayOfWeek().getValue(), start, end)));
    }

    private Preview preview(Pattern pattern) throws Exception {
        return json.readValue(mvc.perform(post("/api/lich/dinh-ky/xem-truoc").with(admin())
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(pattern)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray(), Preview.class);
    }

    private JsonNode read(byte[] bytes) throws Exception {
        return json.readTree(bytes);
    }

    private RequestPostProcessor admin() { return as(admin, "CENTER_ADMIN", tenant); }

    private RequestPostProcessor as(UUID actor, String role, UUID center) {
        return jwt().jwt(j -> j.subject(actor.toString()).claim("tenant_id", center.toString()))
                .authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }

    private void inTenant(UUID id, Runnable work) {
        TenantContext.set(id);
        try { tx.executeWithoutResult(status -> work.run()); }
        finally { TenantContext.clear(); }
    }

    private void account(UUID id, String role) {
        jdbc.update("INSERT INTO tai_khoan(id,tenant_id,keycloak_sub,ho_ten,vai_tro,email) VALUES (?,?,?,'Tài khoản kiểm thử',?,?)",
                id, tenant, id.toString(), role, id + "@example.invalid");
    }

    private void course(UUID center, UUID id, UUID assigned) {
        jdbc.update("INSERT INTO lop(id,tenant_id,ten_lop,hoc_phi_moi_buoi,giao_vien_id) VALUES (?,?,'Lớp kiểm thử',120000,?)",
                id, center, assigned);
    }

    private UUID insertFixture(UUID course, LocalDate date, LocalTime start, LocalTime end) {
        var ids = new java.util.ArrayList<UUID>();
        inTenant(tenant, () -> ids.add(insert(course, date, start, end)));
        return ids.getFirst();
    }

    private UUID insert(UUID course, LocalDate date, LocalTime start, LocalTime end) {
        return jdbc.queryForObject("""
                INSERT INTO buoi_hoc(tenant_id,lop_id,ngay_hoc,gio_bat_dau,gio_ket_thuc) VALUES (?,?,?,?,?) RETURNING id
                """, UUID.class, tenant, course, date, start, end);
    }
}

