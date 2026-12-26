package com.edunest.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.util.ThoiGianVN;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@AutoConfigureMockMvc
class SoHocPhiAcceptanceTest {
    private static final String ROOT = "/api/hoa-don/so-hoc-phi";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired TransactionTemplate tx;

    private final UUID tenant = UUID.randomUUID();
    private final UUID teacher = UUID.randomUUID();
    private final UUID parent = UUID.randomUUID();
    private final UUID admin = UUID.randomUUID();
    private final UUID learner = UUID.randomUUID();
    private final UUID course = UUID.randomUUID();
    private final UUID courseNext = UUID.randomUUID();
    private final UUID enrollment = UUID.randomUUID();
    private final LocalDate today = ThoiGianVN.homNay();
    private final LocalDate month = today.withDayOfMonth(1);
    private final LocalDate prior = month.minusMonths(1);
    private final LocalDate future = month.plusMonths(1);

    @BeforeEach
    void seed() {
        inTenant(() -> {
            jdbc.update("INSERT INTO tenant(id,ten_trung_tam) VALUES (?,'Fixture sổ học phí')",tenant);
            jdbc.update("INSERT INTO tai_khoan(id,tenant_id,keycloak_sub,ho_ten,vai_tro,email) VALUES (?,?,?,'Phụ huynh','PARENT',?)",
                    parent,tenant,parent.toString(),parent+"@example.invalid");
            UUID p = UUID.randomUUID();
            jdbc.update("INSERT INTO phu_huynh(id,tenant_id,ho_ten,tai_khoan_id) VALUES (?,?,'Phụ huynh',?)",p,tenant,parent);
            jdbc.update("INSERT INTO hoc_vien(id,tenant_id,phu_huynh_id,ho_ten) VALUES (?,?,?,'Học viên fixture')",learner,tenant,p);
            for (UUID id : List.of(course,courseNext))
                jdbc.update("INSERT INTO lop(id,tenant_id,ten_lop,hoc_phi_moi_buoi) VALUES (?,?,'Lớp fixture',100000)",id,tenant);
            jdbc.update("INSERT INTO ghi_danh(id,tenant_id,hoc_vien_id,lop_id,ngay_bat_dau) VALUES (?,?,?,?,?)",
                    enrollment,tenant,learner,course,prior.plusDays(2));
        });
    }

    @Test
    void partialPaymentRefundDiscountCloseAndHistory() throws Exception {
        inTenant(() -> {
            session(course,prior.plusDays(1));
            session(course,prior.plusDays(4));
            session(course,prior.plusDays(6));
            session(course,month.plusDays(4));
        });
        open(prior, prior.plusDays(10));
        open(month, month.plusDays(28));
        UUID id = issue(prior, course, 2);
        assertThat(issue(prior, course, 2)).isEqualTo(id);
        Map<String,Object> partial = money("THU",70000,prior.plusDays(9));
        var receipt = write(id,partial,200);
        assertThat(write(id,partial,200).get("id")).isEqualTo(receipt.get("id"));
        var different = new java.util.HashMap<>(partial);
        different.put("soTien", 70001);
        write(id,different,409);
        mvc.perform(get(ROOT+"/{id}",id).with(as(admin,"CENTER_ADMIN",tenant))).andExpect(status().isOk())
                .andExpect(jsonPath("$.hoaDon.thanhToan").value("MOT_PHAN")).andExpect(jsonPath("$.hoaDon.quaHan").value(true))
                .andExpect(jsonPath("$.hoaDon.conNo").value(130000));
        write(id,money("THU",130001,today),409);
        mvc.perform(post(ROOT+"/ky/{thang}/khoa",prior).with(as(admin,"CENTER_ADMIN",tenant))).andExpect(status().isOk());
        JsonNode frozen = read(mvc.perform(get(ROOT+"/ky/{thang}/so",prior).with(as(admin,"CENTER_ADMIN",tenant))));
        write(id,money("THU",1000,prior.plusDays(10)),409);
        var refund = money("HOAN",20000,today);
        refund.put("giaoDichGoc",receipt.get("id").asText());
        refund.put("giamKem",20000);
        write(id,refund,200);
        var excess = money("HOAN",50001,today);
        excess.put("giaoDichGoc",receipt.get("id").asText());
        write(id,excess,409);
        write(id,money("THU",130000,today),200);
        assertThat(read(mvc.perform(get(ROOT+"/ky/{thang}/so",prior).with(as(admin,"CENTER_ADMIN",tenant))))).isEqualTo(frozen);
        mvc.perform(get("/api/bao-cao/doanh-thu").param("thang",prior.toString().substring(0,7)).with(as(admin,"CENTER_ADMIN",tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.tongDaThu").value(70000));
        mvc.perform(get("/api/phu-huynh/hoa-don/{id}",id).with(as(parent,"PARENT",tenant))).andExpect(status().isOk())
                .andExpect(jsonPath("$.hoaDon.conNo").value(0)).andExpect(jsonPath("$.chungTu.length()").value(4))
                .andExpect(jsonPath("$.chungTu[0].lyDo").isEmpty());
        mvc.perform(get("/api/phu-huynh/hoa-don/{id}",id).with(as(UUID.randomUUID(),"PARENT",tenant))).andExpect(status().isNotFound());
        mvc.perform(get(ROOT+"/{id}",id).with(as(admin,"CENTER_ADMIN",UUID.randomUUID()))).andExpect(status().isNotFound());
        mvc.perform(post(ROOT+"/{id}/giao-dich",id).with(as(teacher,"TEACHER",tenant)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(money("THU",1,today)))).andExpect(status().isForbidden());
        inTenant(() -> {
            assertThat(jdbc.queryForObject("SELECT count(*) FROM giao_dich_hoc_phi WHERE hoa_don_id=?",Integer.class,id)).isEqualTo(4);
            assertThat(jdbc.queryForObject("SELECT count(distinct ma_chung_tu) FROM giao_dich_hoc_phi WHERE hoa_don_id=?",Integer.class,id)).isEqualTo(4);
            assertThat(jdbc.queryForObject("SELECT count(*) FROM nhat_ky_kiem_toan WHERE doi_tuong_loai='GIAO_DICH_HOC_PHI'",Integer.class)).isEqualTo(4);
            assertThat(jdbc.queryForObject("SELECT has_table_privilege(current_user,'giao_dich_hoc_phi','DELETE')",Boolean.class)).isFalse();
        });
    }

    @Test
    void concurrentCollectionAndRefundRespectBalances() throws Exception {
        inTenant(() -> session(course,month));
        open(month, today);
        UUID id = issue(month,course,1);
        assertThat(race(id,money("THU",60000,today),money("THU",60000,today))).containsExactlyInAnyOrder(200,409);
        JsonNode detail = read(mvc.perform(get(ROOT+"/{id}",id).with(as(admin,"CENTER_ADMIN",tenant))));
        String origin = detail.at("/chungTu/0/id").asText();
        var a = money("HOAN",40000,today);
        var b = money("HOAN",40000,today);
        a.put("giaoDichGoc",origin);
        b.put("giaoDichGoc",origin);
        assertThat(race(id,a,b)).containsExactlyInAnyOrder(200,409);
    }

    @Test
    void ambiguousLegacyPeriodStaysVisibleButRequiresReconciliation() throws Exception {
        UUID legacy = UUID.randomUUID();
        inTenant(() -> jdbc.update("""
                INSERT INTO hoa_don_hoc_phi(id,tenant_id,ghi_danh_id,ky_hoc_phi,so_tien,han_dong)
                VALUES (?,?,?,'Kỳ chưa đối chiếu',100000,?)
                """,legacy,tenant,enrollment,today));
        open(month,today);
        mvc.perform(get(ROOT+"/{id}",legacy).with(as(admin,"CENTER_ADMIN",tenant))).andExpect(status().isOk())
                .andExpect(jsonPath("$.hoaDon.thanhToan").value("CAN_DOI_CHIEU"))
                .andExpect(jsonPath("$.hoaDon.conNo").value(100000));
        write(legacy,money("THU",100000,today),409);
        mvc.perform(post(ROOT+"/phat-hanh").with(as(admin,"CENTER_ADMIN",tenant)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(Map.of("thang",month,"lopId",course)))).andExpect(status().isConflict());
    }

    @Test
    void cancellationAdjustmentAndMakeupChargeOriginalMonthOnly() throws Exception {
        final UUID[] ids = new UUID[2];
        inTenant(() -> {
            ids[0]=session(course,future.plusDays(2));
            ids[1]=session(course,future.plusDays(3));
        });
        open(future,future.plusDays(20));
        open(future.plusMonths(1),future.plusMonths(1).plusDays(20));
        open(month,today);
        UUID invoice = issue(future,course,2);
        for (UUID id:ids) mvc.perform(post("/api/lich/buoi/{id}/huy",id).with(as(admin,"CENTER_ADMIN",tenant))
                .contentType(MediaType.APPLICATION_JSON).content("{\"phien\":0,\"lyDo\":\"Kiểm thử\"}")).andExpect(status().isOk());
        mvc.perform(post("/api/lich/buoi/{id}/hoc-bu",ids[1]).with(as(admin,"CENTER_ADMIN",tenant))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(Map.of("phien",1,
                    "ngay",future.plusMonths(1).plusDays(2),"batDau","17:30","ketThuc","18:30")))).andExpect(status().isOk());
        mvc.perform(post(ROOT+"/phat-hanh").with(as(admin,"CENTER_ADMIN",tenant)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(Map.of("thang",future.plusMonths(1),"lopId",course)))).andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        var discount = money("GIAM",100000,today);
        discount.put("buoiGocId",ids[0]);
        write(invoice,discount,200);
        assertThat(write(invoice,discount,200).get("loai").asText()).isEqualTo("GIAM");
        discount.put("requestId",UUID.randomUUID());
        write(invoice,discount,409);
        mvc.perform(get(ROOT+"/{id}",invoice).with(as(admin,"CENTER_ADMIN",tenant))).andExpect(status().isOk())
                .andExpect(jsonPath("$.hoaDon.conNo").value(100000)).andExpect(jsonPath("$.buoiCanDieuChinh").isEmpty());
    }

    @Test
    void midMonthLeaveResumeAndTransferUseEffectiveDates() throws Exception {
        LocalDate paused = prior.plusDays(5);
        LocalDate resumed = prior.plusDays(10);
        LocalDate moved = prior.plusDays(15);
        for (var change : List.of(Map.of("trangThai","TAM_NGHI","hieuLuc",paused.toString()),
                Map.of("trangThai","DANG_HOC","hieuLuc",resumed.toString()))) {
            mvc.perform(patch("/api/ghi-danh/{id}/trang-thai",enrollment).with(as(admin,"CENTER_ADMIN",tenant))
                    .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(change))).andExpect(status().isNoContent());
        }
        mvc.perform(post("/api/ghi-danh/{id}/chuyen-lop",enrollment).with(as(admin,"CENTER_ADMIN",tenant))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(Map.of("lopId",courseNext,"hieuLuc",moved))))
                .andExpect(status().isNoContent());
        inTenant(() -> {
            for (int d : List.of(1,4,7,12,15,20)) session(course,prior.plusDays(d));
            session(courseNext,prior.plusDays(14));
            session(courseNext,prior.plusDays(15));
            session(courseNext,prior.plusDays(20));
        });
        open(prior, prior.plusDays(18));
        issue(prior,course,2);
        issue(prior,courseNext,2);
    }

    private void open(LocalDate m, LocalDate due) throws Exception {
        mvc.perform(post(ROOT+"/ky").with(as(admin,"CENTER_ADMIN",tenant)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(Map.of("thang",m,"hanDong",due)))).andExpect(status().isOk());
    }

    private UUID issue(LocalDate m, UUID c, int count) throws Exception {
        var result = mvc.perform(post(ROOT+"/phat-hanh").with(as(admin,"CENTER_ADMIN",tenant)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(Map.of("thang",m,"lopId",c))))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].soBuoi").value(count));
        return UUID.fromString(read(result).at("/0/id").asText());
    }

    private Map<String,Object> money(String type,int amount,LocalDate day) {
        var body = new java.util.HashMap<String,Object>(Map.of("requestId",UUID.randomUUID(),"loai",type,"soTien",amount,
                "ngay",day,"lyDo","Kiểm thử sổ thu"));
        if (!type.equals("GIAM")) body.put("phuongThuc","TIEN_MAT");
        return body;
    }

    private JsonNode write(UUID invoice,Map<String,Object> body,int expected) throws Exception {
        return read(mvc.perform(request(invoice,body)).andExpect(status().is(expected)));
    }

    private RequestBuilder request(UUID id, Map<String,Object> body) throws Exception {
        return post(ROOT+"/{id}/giao-dich",id).with(as(admin,"CENTER_ADMIN",tenant)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(body));
    }

    private List<Integer> race(UUID id,Map<String,Object> a,Map<String,Object> b) throws Exception {
        var start = new CountDownLatch(1);
        try(var pool = Executors.newFixedThreadPool(2)) {
            var one = pool.submit(() -> { start.await(); return mvc.perform(request(id,a)).andReturn().getResponse().getStatus(); });
            var two = pool.submit(() -> { start.await(); return mvc.perform(request(id,b)).andReturn().getResponse().getStatus(); });
            start.countDown();
            return List.of(one.get(15,TimeUnit.SECONDS),two.get(15,TimeUnit.SECONDS));
        }
    }

    private JsonNode read(org.springframework.test.web.servlet.ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsByteArray());
    }

    private UUID session(UUID lop,LocalDate day) {
        return jdbc.queryForObject("""
                INSERT INTO buoi_hoc(tenant_id,lop_id,ngay_hoc,gio_bat_dau,gio_ket_thuc)
                VALUES (?,?,?,TIME '17:30',TIME '18:30') RETURNING id
                """,UUID.class,tenant,lop,day);
    }

    private void inTenant(Runnable work) {
        TenantContext.set(tenant);
        try { tx.executeWithoutResult(status -> work.run()); }
        finally { TenantContext.clear(); }
    }

    private RequestPostProcessor as(UUID user,String role,UUID center) {
        return jwt().jwt(j -> j.subject(user.toString()).claim("tenant_id",center.toString()))
                .authorities(new SimpleGrantedAuthority("ROLE_"+role));
    }
}

