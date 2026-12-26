package com.edunest.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.edunest.backend.tenant.TenantContext;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@AutoConfigureMockMvc
class HocVienHoSoTest {
    private static final String URL = "/api/hoc-vien";
    private final UUID a = UUID.randomUUID();
    private final UUID b = UUID.randomUUID();
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired TransactionTemplate tx;

    @BeforeEach
    void seed() {
        for (UUID tenant : new UUID[]{a, b}) {
            inTenant(tenant, () -> jdbc.update("INSERT INTO tenant(id, ten_trung_tam) VALUES (?, 'Hồ sơ test')", tenant));
        }
    }

    @AfterEach
    void cleanup() {
        for (UUID tenant : new UUID[]{a, b}) {
            inTenant(tenant, () -> jdbc.update("DELETE FROM tenant WHERE id = ?", tenant));
        }
    }

    @Test
    void manualCreateUpdateDuplicateArchiveRestoreAndDelete() throws Exception {
        String id = create(a, "  Võ An  ");
        mvc.perform(get(URL + "/" + id).with(as(a, "CENTER_ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.hoTen").value("Võ An"));
        mvc.perform(post(URL).with(as(a, "CENTER_ADMIN")).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"hoTen":"võ an"}
                        """)).andExpect(status().isConflict());
        create(b, "Võ An");
        mvc.perform(put(URL + "/" + id).with(as(a, "CENTER_ADMIN")).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"hoTen":"Võ An mới","ngaySinh":"2013-04-21","phuHuynh":{"hoTen":"Võ Xuân","sdtZalo":"0901234567","email":"demo@example.invalid"}}
                        """)).andExpect(status().isOk()).andExpect(jsonPath("$.phuHuynh.hoTen").value("Võ Xuân"));
        mvc.perform(get(URL + "/" + id).with(as(a, "CENTER_ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.ngaySinh").value("2013-04-21"));
        changeArchive(a, id, true).andExpect(status().isOk()).andExpect(jsonPath("$.luuTru").value(true));
        mvc.perform(get(URL).with(as(a, "CENTER_ADMIN"))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].luuTru").value(true));
        mvc.perform(get(URL).param("page", "0").param("luuTru", "true").with(as(a, "CENTER_ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.rows[0].id").value(id));
        mvc.perform(get(URL + "/kha-dung-ghi-danh").with(as(a, "CENTER_ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        changeArchive(a, id, false).andExpect(status().isOk()).andExpect(jsonPath("$.luuTru").value(false));
        mvc.perform(delete(URL + "/" + id).with(as(a, "CENTER_ADMIN"))).andExpect(status().isNoContent());
        mvc.perform(get(URL + "/" + id).with(as(a, "CENTER_ADMIN"))).andExpect(status().isNotFound());
        inTenant(a, () -> assertThat(jdbc.queryForObject("SELECT count(*) FROM nhat_ky_kiem_toan WHERE doi_tuong_id = ?", Long.class,
                UUID.fromString(id))).isEqualTo(5));
    }

    @Test
    void validatesAndRetainsTenantAndRoleBoundaries() throws Exception {
        String id = create(b, "Hồ sơ tenant B");
        mvc.perform(get(URL + "/" + id).with(as(a, "CENTER_ADMIN"))).andExpect(status().isNotFound());
        mvc.perform(put(URL + "/" + id).with(as(a, "CENTER_ADMIN")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"hoTen\":\"Khác tenant\"}")).andExpect(status().isNotFound());
        mvc.perform(delete(URL + "/" + id).with(as(a, "CENTER_ADMIN"))).andExpect(status().isNotFound());
        changeArchive(a, id, true).andExpect(status().isNotFound());
        for (String role : new String[]{"TEACHER", "PARENT"}) {
            mvc.perform(get(URL + "/" + id).with(as(b, role))).andExpect(status().isForbidden());
            mvc.perform(delete(URL + "/" + id).with(as(b, role))).andExpect(status().isForbidden());
            mvc.perform(post(URL).with(as(b, role)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"hoTen\":\"Không đủ quyền\"}")).andExpect(status().isForbidden());
        }
        mvc.perform(post(URL).with(as(a, "CENTER_ADMIN")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"hoTen\":\"   \"}")).andExpect(status().isBadRequest());
        mvc.perform(post(URL).with(as(a, "CENTER_ADMIN")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"hoTen\":\"Ngày không hợp lệ\",\"ngaySinh\":\"2999-04-21\"}")).andExpect(status().isBadRequest());
    }

    @Test
    void retainsHistoricalEnrollmentAttendanceAndPaidInvoice() throws Exception {
        String id = create(a, "Hồ sơ có lịch sử");
        UUID student = UUID.fromString(id);
        UUID lop = UUID.randomUUID();
        UUID buoi = UUID.randomUUID();
        UUID ghiDanh = UUID.randomUUID();
        inTenant(a, () -> {
            jdbc.update("INSERT INTO lop(id,tenant_id,ten_lop) VALUES (?,?,'Lớp test')", lop, a);
            jdbc.update("INSERT INTO buoi_hoc(id,tenant_id,lop_id,ngay_hoc,gio_bat_dau,gio_ket_thuc) VALUES (?,?,?,CURRENT_DATE,'17:00','18:00')", buoi, a, lop);
            jdbc.update("INSERT INTO ghi_danh(id,tenant_id,hoc_vien_id,lop_id) VALUES (?,?,?,?)", ghiDanh, a, student, lop);
            jdbc.update("INSERT INTO diem_danh(tenant_id,buoi_hoc_id,hoc_vien_id,trang_thai) VALUES (?,?,?,'CO_MAT')", a, buoi, student);
            jdbc.update("""
                    INSERT INTO hoa_don_hoc_phi(tenant_id,ghi_danh_id,ky_hoc_phi,so_tien,so_buoi,han_dong,trang_thai)
                    VALUES (?,?,'2026-12',100000,1,CURRENT_DATE,'DA_THANH_TOAN')
                    """, a, ghiDanh);
        });
        mvc.perform(get("/api/tong-quan").with(as(a, "CENTER_ADMIN"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.chiSo.tongHocVien").value(1));
        changeArchive(a, id, true).andExpect(status().isConflict());
        inTenant(a, () -> jdbc.update("UPDATE ghi_danh SET trang_thai = 'DA_NGHI' WHERE id = ?", ghiDanh));
        changeArchive(a, id, true).andExpect(status().isOk());
        mvc.perform(post("/api/ghi-danh").with(as(a, "CENTER_ADMIN")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"lopId\":\"" + lop + "\",\"hocVienIds\":[\"" + id + "\"]}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.message").value("Hãy khôi phục hồ sơ học viên trước khi ghi danh."));
        mvc.perform(delete(URL + "/" + id).with(as(a, "CENTER_ADMIN"))).andExpect(status().isConflict());
        assertThrows(DataIntegrityViolationException.class,
                () -> inTenant(a, () -> jdbc.update("DELETE FROM hoc_vien WHERE id = ?", student)));
        mvc.perform(post(URL + "/search").with(as(a, "CENTER_ADMIN")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"page\":0,\"size\":1,\"q\":\"có lịch sử\",\"luuTru\":true,\"lopId\":\"" + lop + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.rows[0].id").value(id));
        mvc.perform(get(URL).param("page", "1").param("size", "1").param("lopId", lop.toString()).with(as(a, "CENTER_ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.rows.length()").value(0));
        mvc.perform(get("/api/tong-quan").with(as(a, "CENTER_ADMIN"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.chiSo.tongHocVien").value(0));
        mvc.perform(get("/api/ghi-danh/lop/" + lop).with(as(a, "CENTER_ADMIN"))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].trangThai").value("DA_NGHI"));
        mvc.perform(get("/api/hoa-don").with(as(a, "CENTER_ADMIN"))).andExpect(status().isOk());
        inTenant(a, () -> {
            assertThat(jdbc.queryForObject("SELECT trang_thai FROM hoa_don_hoc_phi WHERE ghi_danh_id = ?", String.class, ghiDanh)).isEqualTo("DA_THANH_TOAN");
            assertThat(jdbc.queryForObject("SELECT trang_thai FROM diem_danh WHERE hoc_vien_id = ?", String.class, student)).isEqualTo("CO_MAT");
        });
    }

    private String create(UUID tenant, String name) throws Exception {
        var response = mvc.perform(post(URL).with(as(tenant, "CENTER_ADMIN")).contentType(MediaType.APPLICATION_JSON)
                .content(json.createObjectNode().put("hoTen", name).toString())).andExpect(status().isCreated()).andReturn();
        return json.readTree(response.getResponse().getContentAsByteArray()).get("id").asText();
    }

    private org.springframework.test.web.servlet.ResultActions changeArchive(UUID tenant, String id, boolean archived) throws Exception {
        return mvc.perform(patch(URL + "/" + id + "/trang-thai").with(as(tenant, "CENTER_ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"luuTru\":" + archived + "}"));
    }

    private RequestPostProcessor as(UUID tenant, String role) {
        return jwt().jwt(token -> token.subject(UUID.randomUUID().toString()).claim("tenant_id", tenant.toString()))
                .authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }

    private void inTenant(UUID tenant, Runnable operation) {
        TenantContext.set(tenant);
        try {
            tx.executeWithoutResult(result -> operation.run());
        } finally {
            TenantContext.clear();
        }
    }
}
