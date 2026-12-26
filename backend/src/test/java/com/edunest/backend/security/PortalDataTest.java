package com.edunest.backend.security;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.edunest.backend.nhacno.NhacNoRepository;
import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.util.ThoiGianVN;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@AutoConfigureMockMvc
class PortalDataTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired TransactionTemplate tx;
    @Autowired NhacNoRepository nhacNo;

    final UUID tenant = UUID.randomUUID();
    final UUID teacher = UUID.randomUUID();
    final UUID parent = UUID.randomUUID();
    final UUID otherParent = UUID.randomUUID();
    final UUID lop = UUID.randomUUID();
    final UUID buoi = UUID.randomUUID();
    final UUID hocVien = UUID.randomUUID();
    final UUID lopKhac = UUID.randomUUID();
    final UUID buoiKhac = UUID.randomUUID();
    final LocalDate ngay = ThoiGianVN.homNay();

    @BeforeEach
    void ghiFixtures() {
        TenantContext.set(tenant);
        try {
            tx.executeWithoutResult(s -> {
                jdbc.update("INSERT INTO tenant(id, ten_trung_tam) VALUES (?, 'Kiểm thử cổng người dùng')", tenant);
                taiKhoan(teacher, "TEACHER");
                taiKhoan(parent, "PARENT");
                taiKhoan(otherParent, "PARENT");
                lop(lop, buoi, teacher);
                lop(lopKhac, buoiKhac, null);
                UUID phuHuynh = UUID.randomUUID();
                UUID ghiDanh = UUID.randomUUID();
                jdbc.update("""
                        INSERT INTO phu_huynh(id, tenant_id, ho_ten, tai_khoan_id)
                        VALUES (?, ?, 'Phụ huynh kiểm thử', ?)
                        """, phuHuynh, tenant, parent);
                jdbc.update("INSERT INTO hoc_vien(id, tenant_id, phu_huynh_id, ho_ten) VALUES (?, ?, ?, 'Học viên đã liên kết')",
                        hocVien, tenant, phuHuynh);
                jdbc.update("INSERT INTO ghi_danh(id, tenant_id, hoc_vien_id, lop_id, ngay_bat_dau) VALUES (?, ?, ?, ?, ?)",
                        ghiDanh, tenant, hocVien, lop, ngay);
                jdbc.update("""
                        INSERT INTO hoa_don_hoc_phi(tenant_id, ghi_danh_id, ky_hoc_phi, so_tien, so_buoi, han_dong)
                        VALUES (?, ?, 'Kỳ kiểm thử', 150000, 1, ?)
                        """, tenant, ghiDanh, ngay);
                jdbc.update("INSERT INTO diem_danh(tenant_id, buoi_hoc_id, hoc_vien_id, trang_thai) VALUES (?, ?, ?, 'CO_MAT')",
                        tenant, buoi, hocVien);
            });
        } finally {
            TenantContext.clear();
        }
    }

    @AfterEach
    void xoaFixtures() {
        TenantContext.set(tenant);
        try {
            tx.executeWithoutResult(s -> jdbc.update("DELETE FROM tenant WHERE id = ?", tenant));
        } finally {
            TenantContext.clear();
        }
    }

    @Test
    void phuHuynhChiThayBanGhiDaLienKet() throws Exception {
        mvc.perform(get("/api/phu-huynh/diem-danh").with(as(parent, "PARENT", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].tenHocVien").value("Học viên đã liên kết"))
                .andExpect(jsonPath("$[0].trangThai").value("CO_MAT"));
        mvc.perform(get("/api/phu-huynh/hoa-don").with(as(parent, "PARENT", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].soTien").value(150000))
                .andExpect(jsonPath("$[0].trangThai").value("CHUA_THANH_TOAN"));
        mvc.perform(get("/api/phu-huynh/hoa-don").with(as(otherParent, "PARENT", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/phu-huynh/diem-danh").with(as(parent, "PARENT", UUID.randomUUID())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/phu-huynh/hoa-don").with(as(teacher, "TEACHER", tenant)))
                .andExpect(status().isForbidden());
    }

    @Test
    void giaoVienDiemDanhLopDuocGiao() throws Exception {
        mvc.perform(get("/api/lop").with(as(teacher, "TEACHER", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(lop.toString()));
        mvc.perform(get("/api/lop/{id}/buoi-hoc", lopKhac).with(as(teacher, "TEACHER", tenant)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/diem-danh/buoi-hoc/{id}", buoiKhac).with(as(teacher, "TEACHER", tenant)))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/diem-danh").with(as(teacher, "TEACHER", tenant)).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"buoiHocId":"%s","danhSach":[{"hocVienId":"%s","trangThai":"CO_PHEP"}]}
                        """.formatted(buoi, hocVien)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].trangThai").value("CO_PHEP"));
        mvc.perform(get("/api/phu-huynh/diem-danh").with(as(parent, "PARENT", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].trangThai").value("CO_PHEP"));
    }

    @Test
    void studentPaginationKeepsTenantSearchAndLegacyContract() throws Exception {
        UUID admin = UUID.randomUUID();
        mvc.perform(get("/api/hoc-vien").with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(hocVien.toString()));
        for (String sort : List.of("name", "dob", "parent")) {
            mvc.perform(get("/api/hoc-vien").param("page", "0").param("size", "1").param("sort", sort)
                            .with(as(admin, "CENTER_ADMIN", tenant)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                    .andExpect(jsonPath("$.rows[0].id").value(hocVien.toString()));
        }
        mvc.perform(post("/api/hoc-vien/search").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"page\":0,\"size\":1,\"q\":\"PHỤ HUYNH\"}")
                        .with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.rows[0].id").value(hocVien.toString()));
        mvc.perform(get("/api/hoc-vien").param("page", "999").with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.rows").isEmpty());
        mvc.perform(get("/api/hoc-vien").param("page", "0").with(as(admin, "CENTER_ADMIN", UUID.randomUUID())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0))
                .andExpect(jsonPath("$.rows").isEmpty());
        mvc.perform(get("/api/hoc-vien").param("page", "-1").with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/hoc-vien").param("page", "0").with(as(teacher, "TEACHER", tenant)))
                .andExpect(status().isForbidden());
    }

    @Test
    void dashboardDoiChieuDuLieuVaSoLieuRong() throws Exception {
        UUID admin = UUID.randomUUID();
        mvc.perform(get("/api/hoa-don").param("kyHocPhi", "  KỲ KIỂM THỬ ")
                        .with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].tenHocVien").value("Học viên đã liên kết"));
        mvc.perform(get("/api/hoa-don").param("lopId", lopKhac.toString())
                        .with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mvc.perform(get("/api/hoa-don").with(as(admin, "CENTER_ADMIN", UUID.randomUUID())))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mvc.perform(get("/api/tong-quan").with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.chiSo.tongHocVien").value(1))
                .andExpect(jsonPath("$.chiSo.soDenHan").value(1))
                .andExpect(jsonPath("$.thuTheoThang[0].conNo").value(150000))
                .andExpect(jsonPath("$.thuTheoThang[0].daThu").value(0))
                .andExpect(jsonPath("$.chuyenCan[0].tiLe").value(100.0))
                .andExpect(jsonPath("$.lichHomNay.length()").value(2));
        mvc.perform(get("/api/tong-quan").with(as(admin, "CENTER_ADMIN", UUID.randomUUID())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.chiSo.soDenHan").value(0))
                .andExpect(jsonPath("$.thuTheoThang.length()").value(0))
                .andExpect(jsonPath("$.chuyenCan.length()").value(0));
    }

    @Test
    void tinhLaiKhongDoiHoaDonDaThanhToanHoacTaoTrungKy() throws Exception {
        TenantContext.set(tenant);
        try {
            tx.executeWithoutResult(s -> jdbc.update("""
                    UPDATE hoa_don_hoc_phi SET trang_thai = 'DA_THANH_TOAN', ngay_thanh_toan = ?
                    WHERE tenant_id = ?
                    """, ngay, tenant));
        } finally {
            TenantContext.clear();
        }
        mvc.perform(post("/api/hoa-don/tinh-hoc-phi")
                .with(as(UUID.randomUUID(), "CENTER_ADMIN", tenant)).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"lopId":"%s","kyHocPhi":"  kỳ kiểm thử  ","hanDong":"%s"}
                        """.formatted(lop, ngay.plusDays(7))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].soTien").value(150000))
                .andExpect(jsonPath("$[0].hanDong").value(ngay.toString()))
                .andExpect(jsonPath("$[0].trangThai").value("DA_THANH_TOAN"));
    }

    @Test
    void mauExcelDocDuocVaChiNhapDongHopLe() throws Exception {
        UUID admin = UUID.randomUUID();
        byte[] template = Files.readAllBytes(Path.of("..", "frontend", "public", "mau-hoc-vien.xlsx"));
        mvc.perform(multipart("/api/hoc-vien/excel/preview")
                .file(new MockMultipartFile("file", "mau.xlsx", "application/octet-stream", template))
                .with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.tongSoDong").value(0));

        byte[] rows;
        try (var in = new ByteArrayInputStream(template);
                var book = new XSSFWorkbook(in); var out = new ByteArrayOutputStream()) {
            var sheet = book.getSheetAt(0);
            List<String> ngaySinh = List.of("20/02/2012", "30/02/2012", "2012-02-20");
            for (int i = 0; i < ngaySinh.size(); i++) {
                var row = sheet.createRow(i + 1);
                row.createCell(0).setCellValue("Phụ huynh từ workbook");
                row.createCell(1).setCellValue("0900000001");
                row.createCell(3).setCellValue(i == 1 ? "Dòng ngày sinh lỗi" : "Học viên hợp lệ");
                row.createCell(4).setCellValue(ngaySinh.get(i));
            }
            book.write(out);
            rows = out.toByteArray();
        }
        mvc.perform(multipart("/api/hoc-vien/excel/preview")
                .file(new MockMultipartFile("file", "du-lieu.xlsx", "application/octet-stream", rows))
                .with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.soDongHopLe").value(1))
                .andExpect(jsonPath("$.soDongLoi").value(2));
        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(rows));
        String lookup = "{\"sha256\":\"" + hash + "\"}";
        String statusUrl = "/api/hoc-vien/excel/import-status";
        mvc.perform(post(statusUrl).contentType(MediaType.APPLICATION_JSON).content(lookup)
                .with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("NOT_CONFIRMED"))
                .andExpect(jsonPath("$.receipt").doesNotExist());
        assertEquals(List.of(200, 200), dongThoi(() -> mvc.perform(multipart("/api/hoc-vien/excel/import")
                .file(new MockMultipartFile("file", "du-lieu.xlsx", "application/octet-stream", rows))
                .with(as(admin, "CENTER_ADMIN", tenant))).andReturn().getResponse().getStatus()));
        assertEquals(1, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM bien_nhan_nhap_excel", Integer.class)));
        mvc.perform(post(statusUrl).contentType(MediaType.APPLICATION_JSON).content(lookup)
                .with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMMITTED"))
                .andExpect(jsonPath("$.receipt.sha256").value(hash));
        mvc.perform(post(statusUrl).contentType(MediaType.APPLICATION_JSON).content(lookup)
                .with(as(UUID.randomUUID(), "CENTER_ADMIN", UUID.randomUUID())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("NOT_CONFIRMED"));
        mvc.perform(post(statusUrl).contentType(MediaType.APPLICATION_JSON).content(lookup)
                .with(as(teacher, "TEACHER", tenant))).andExpect(status().isForbidden());
        mvc.perform(post(statusUrl).contentType(MediaType.APPLICATION_JSON).content(lookup)
                .with(as(parent, "PARENT", tenant))).andExpect(status().isForbidden());
        mvc.perform(post(statusUrl).contentType(MediaType.APPLICATION_JSON).content("{\"sha256\":\"invalid\"}")
                .with(as(admin, "CENTER_ADMIN", tenant))).andExpect(status().isBadRequest());
        mvc.perform(get("/api/hoc-vien").with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[?(@.hoTen == 'Học viên hợp lệ')].ngaySinh",
                        org.hamcrest.Matchers.contains("2012-02-20")));
    }

    @Test
    void mauExcelRollbackHocVienPhuHuynhVaBienNhanNeuXungDotSauDongHopLe() throws Exception {
        UUID admin = UUID.randomUUID();
        scoped(() -> jdbc.update("INSERT INTO phu_huynh(tenant_id, ho_ten, sdt_zalo) VALUES (?, ?, ?)",
                tenant, "Tên phụ huynh đã lưu", "0900000212"));
        byte[] rows;
        try (var in = Files.newInputStream(Path.of("..", "frontend", "public", "mau-hoc-vien.xlsx"));
                var book = new XSSFWorkbook(in); var out = new ByteArrayOutputStream()) {
            var sheet = book.getSheetAt(0);
            for (int i = 1; i <= 2; i++) {
                var row = sheet.createRow(i);
                row.createCell(0).setCellValue("Phụ huynh trong tệp " + i);
                row.createCell(1).setCellValue("090000021" + i);
                row.createCell(3).setCellValue("Học viên kiểm tra rollback " + i);
                row.createCell(4).setCellValue("20/02/2012");
            }
            book.write(out);
            rows = out.toByteArray();
        }
        mvc.perform(multipart("/api/hoc-vien/excel/preview")
                .file(new MockMultipartFile("file", "du-lieu.xlsx", "application/octet-stream", rows))
                .with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.soDongHopLe").value(2));
        mvc.perform(multipart("/api/hoc-vien/excel/import")
                .file(new MockMultipartFile("file", "du-lieu.xlsx", "application/octet-stream", rows))
                .with(as(admin, "CENTER_ADMIN", tenant))).andExpect(status().isConflict());
        assertEquals(0, scoped(() -> jdbc.queryForObject(
                "SELECT count(*) FROM hoc_vien WHERE ho_ten LIKE 'Học viên kiểm tra rollback %'", Integer.class)));
        assertEquals(0, scoped(() -> jdbc.queryForObject(
                "SELECT count(*) FROM phu_huynh WHERE sdt_zalo = '0900000211'", Integer.class)));
        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(rows));
        mvc.perform(post("/api/hoc-vien/excel/import-status").contentType(MediaType.APPLICATION_JSON)
                .content("{\"sha256\":\"" + hash + "\"}").with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("NOT_CONFIRMED"));
    }

    @Test
    void baoToanLichSuKhiXoaLopVaHuyGhiDanh() throws Exception {
        UUID admin = UUID.randomUUID();
        UUID ghiDanh = scoped(() -> jdbc.queryForObject("SELECT id FROM ghi_danh", UUID.class));
        mvc.perform(delete("/api/lop/{id}", lop).with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isConflict());
        assertEquals(1, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM hoa_don_hoc_phi", Integer.class)));
        scoped(() -> jdbc.update("DELETE FROM hoa_don_hoc_phi"));
        mvc.perform(delete("/api/ghi-danh/{id}", ghiDanh).with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isNoContent());
        assertEquals("DA_NGHI", scoped(() -> jdbc.queryForObject("SELECT trang_thai FROM ghi_danh", String.class)));
        assertEquals(1, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM diem_danh", Integer.class)));
    }

    @Test
    void haiLanTinhVaHaiLanXacNhanDongThoiChiGhiMotLan() throws Exception {
        UUID admin = UUID.randomUUID();
        scoped(() -> jdbc.update("UPDATE lop SET hoc_phi_moi_buoi = 100000.25 WHERE id = ?", lop));
        String tinhPhi = """
                {"lopId":"%s","kyHocPhi":" Kỳ song song ","hanDong":"%s"}
                """.formatted(lop, ngay);
        assertEquals(List.of(200, 200), dongThoi(() ->
                mvc.perform(post("/api/hoa-don/tinh-hoc-phi").with(as(admin, "CENTER_ADMIN", tenant))
                        .contentType(MediaType.APPLICATION_JSON).content(tinhPhi)).andReturn().getResponse().getStatus()));
        UUID hd = scoped(() -> jdbc.queryForObject(
                "SELECT id FROM hoa_don_hoc_phi WHERE ky_hoc_phi='Kỳ song song'", UUID.class));
        int version = scoped(() -> jdbc.queryForObject(
                "SELECT version FROM hoa_don_hoc_phi WHERE id = ?", Integer.class, hd));
        int truoc = scoped(() -> jdbc.queryForObject("SELECT count(*) FROM nhat_ky_kiem_toan", Integer.class));
        assertEquals(List.of(204, 204), dongThoi(() ->
                mvc.perform(patch("/api/hoa-don/{id}/trang-thai", hd).with(as(admin, "CENTER_ADMIN", tenant))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"trangThai\":\"DA_THANH_TOAN\",\"version\":" + version + "}"))
                        .andReturn().getResponse().getStatus()));
        assertEquals(truoc + 1, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM nhat_ky_kiem_toan", Integer.class)));
        mvc.perform(patch("/api/hoa-don/{id}/trang-thai", hd).with(as(admin, "CENTER_ADMIN", tenant))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"trangThai\":\"CHUA_THANH_TOAN\",\"version\":" + version + "}"))
                .andExpect(status().isConflict());
        assertEquals("100000.25", scoped(() -> jdbc.queryForObject(
                "SELECT so_tien::text FROM hoa_don_hoc_phi WHERE id = ?", String.class, hd)));
        assertEquals(ngay, scoped(() -> jdbc.queryForObject(
                "SELECT ngay_thanh_toan FROM hoa_don_hoc_phi WHERE id = ?", LocalDate.class, hd)));
    }

    @Test
    void diemDanhDongThoiChanBanCuVaRollbackCaLo() throws Exception {
        UUID hocVien2 = UUID.randomUUID();
        scoped(() -> {
            jdbc.update("INSERT INTO hoc_vien(id, tenant_id, ho_ten) VALUES (?, ?, 'Học viên thứ hai')", hocVien2, tenant);
            return jdbc.update("INSERT INTO ghi_danh(tenant_id, hoc_vien_id, lop_id, ngay_bat_dau) VALUES (?, ?, ?, ?)",
                    tenant, hocVien2, lop, ngay);
        });
        AtomicInteger thuTu = new AtomicInteger();
        List<Integer> codes = dongThoi(() -> mvc.perform(
                post("/api/diem-danh").with(as(teacher, "TEACHER", tenant)).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"buoiHocId":"%s","danhSach":[{"hocVienId":"%s","trangThai":"%s","version":0}]}
                        """.formatted(buoi, hocVien, thuTu.getAndIncrement() == 0 ? "VANG" : "CO_PHEP")))
                .andReturn().getResponse().getStatus());
        assertEquals(List.of(200, 409), codes.stream().sorted().toList());
        mvc.perform(post("/api/diem-danh").with(as(teacher, "TEACHER", tenant)).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"buoiHocId":"%s","danhSach":[
                          {"hocVienId":"%s","trangThai":"CO_MAT","version":-1},
                          {"hocVienId":"%s","trangThai":"CO_MAT","version":0}
                        ]}
                        """.formatted(buoi, hocVien2, hocVien)))
                .andExpect(status().isConflict());
        assertEquals(1, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM diem_danh", Integer.class)));
        assertEquals(1, scoped(() -> jdbc.queryForObject("SELECT version FROM diem_danh", Integer.class)));
    }

    @Test
    void kiemTraLai21DuongDiCachLyTenant() throws Exception {
        UUID other = UUID.randomUUID();
        UUID admin = UUID.randomUUID();
        UUID enrollment = scoped(() -> jdbc.queryForObject("SELECT id FROM ghi_danh", UUID.class));
        UUID invoice = scoped(() -> jdbc.queryForObject("SELECT id FROM hoa_don_hoc_phi", UUID.class));
        TenantContext.set(other);
        try {
            tx.executeWithoutResult(s -> jdbc.update("INSERT INTO tenant(id, ten_trung_tam) VALUES (?, 'Tenant B kiểm thử')", other));
        } finally {
            TenantContext.clear();
        }
        try {
            var actor = as(admin, "CENTER_ADMIN", other);
            for (String path : List.of("/api/hoc-vien", "/api/hoc-vien/kha-dung-ghi-danh", "/api/lop",
                    "/api/hoa-don", "/api/hoa-don?lopId=" + lop, "/api/nhac-no/lich-su")) {
                mvc.perform(get(path).with(actor)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
            }
            mvc.perform(get("/api/tenant/current?tenantId=" + tenant).header("X-Tenant-Id", tenant.toString()).with(actor))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(other.toString()));
            mvc.perform(get("/api/tong-quan").with(actor)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.chiSo.tongHocVien").value(0)).andExpect(jsonPath("$.chiSo.soLopMo").value(0));
            mvc.perform(get("/api/audit-log").with(actor)).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
            mvc.perform(get("/api/bao-cao/doanh-thu").param("thang", ngay.toString().substring(0, 7)).with(actor))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.soHoaDon").value(0));

            for (var endpoint : List.of(
                    get("/api/lop/{id}", lop),
                    get("/api/lop/{id}/buoi-hoc", lop),
                    get("/api/diem-danh/buoi-hoc/{id}", buoi),
                    put("/api/lop/{id}", lop).content("{\"tenLop\":\"Lớp ngoài phạm vi\",\"hocPhiMoiBuoi\":90000}"),
                    post("/api/lop/{id}/buoi-hoc-thu-cong", lop).content("""
                            {"lopId":"%s","ngayHoc":"%s","gioBatDau":"20:00:00","thoiLuongPhut":45}
                            """.formatted(lop, ngay)),
                    post("/api/lop/{id}/sinh-buoi-hoc", lop).content("""
                            {"ngayBatDau":"%s","soBuoi":1,"thuTrongTuan":[1],"gioBatDau":"20:00:00","thoiLuongPhut":45}
                            """.formatted(ngay)),
                    post("/api/ghi-danh").content("""
                            {"lopId":"%s","hocVienIds":["%s"],"ngayBatDau":"%s"}
                            """.formatted(lop, hocVien, ngay)),
                    patch("/api/ghi-danh/{id}/trang-thai", enrollment).content("{\"trangThai\":\"DA_NGHI\"}"),
                    post("/api/diem-danh").content("""
                            {"buoiHocId":"%s","danhSach":[{"hocVienId":"%s","trangThai":"VANG","version":0}]}
                            """.formatted(buoi, hocVien)),
                    patch("/api/hoa-don/{id}/trang-thai", invoice).content("{\"trangThai\":\"DA_THANH_TOAN\",\"version\":0}"),
                    post("/api/hoa-don/tinh-hoc-phi").content("""
                            {"lopId":"%s","kyHocPhi":"Kỳ ngoài phạm vi","hanDong":"%s"}
                            """.formatted(lop, ngay)))) {
                mvc.perform(endpoint.with(actor).contentType(MediaType.APPLICATION_JSON)).andExpect(result ->
                        assertTrue(List.of(400, 403, 404).contains(result.getResponse().getStatus()),
                                result.getRequest().getMethod() + " " + result.getRequest().getRequestURI()));
            }
            assertEquals("DANG_HOC", scoped(() -> jdbc.queryForObject("SELECT trang_thai FROM ghi_danh", String.class)));
            assertEquals("CO_MAT", scoped(() -> jdbc.queryForObject("SELECT trang_thai FROM diem_danh", String.class)));
            assertEquals("CHUA_THANH_TOAN", scoped(() -> jdbc.queryForObject("SELECT trang_thai FROM hoa_don_hoc_phi", String.class)));
        } finally {
            TenantContext.set(other);
            try {
                tx.executeWithoutResult(s -> jdbc.update("DELETE FROM tenant WHERE id = ?", other));
            } finally {
                TenantContext.clear();
            }
        }
    }


    @Test
    void chongXungDotLichCungGiaoVienVaChoPhepGioLienKe() throws Exception {
        UUID admin = UUID.randomUUID();
        mvc.perform(put("/api/lop/{id}", lopKhac).with(as(admin, "CENTER_ADMIN", tenant))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"tenLop":"Lớp có lịch trùng","hocPhiMoiBuoi":90000.25,"giaoVienId":"%s"}
                        """.formatted(teacher)))
                .andExpect(status().isConflict());

        String buoiMoi = """
                {"lopId":"%s","ngayHoc":"%s","gioBatDau":"%s","thoiLuongPhut":45,"choPhepNgayQuaKhu":true}
                """;
        mvc.perform(post("/api/lop/{id}/buoi-hoc-thu-cong", lop).with(as(admin, "CENTER_ADMIN", tenant))
                .contentType(MediaType.APPLICATION_JSON).content(buoiMoi.formatted(lop, ngay, "09:30:00")))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/lop/{id}/buoi-hoc-thu-cong", lop).with(as(admin, "CENTER_ADMIN", tenant))
                .contentType(MediaType.APPLICATION_JSON).content(buoiMoi.formatted(lop, ngay, "10:00:00")))
                .andExpect(status().isCreated());
        assertEquals(3, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM buoi_hoc", Integer.class)));
    }


    @Test
    void nhacNoBoQuaHoaDonDaDoiHoacKhongCoKhoanPhaiThu() {
        var snapshot = scoped(() -> nhacNo.timHoaDonDenHan(ngay, ngay).getFirst());
        assertTrue(scoped(() -> nhacNo.hoaDonVanCanNhac(snapshot)));
        scoped(() -> jdbc.update("UPDATE hoa_don_hoc_phi SET so_tien = 0 WHERE id = ?", snapshot.hoaDonId()));
        assertFalse(scoped(() -> nhacNo.hoaDonVanCanNhac(snapshot)));
        assertEquals(List.of(), scoped(() -> nhacNo.timHoaDonDenHan(ngay, ngay)));
        scoped(() -> jdbc.update("""
                UPDATE hoa_don_hoc_phi
                SET so_tien = ?, trang_thai = 'DA_THANH_TOAN', ngay_thanh_toan = ?
                WHERE id = ?
                """, snapshot.soTien(), ngay, snapshot.hoaDonId()));
        assertFalse(scoped(() -> nhacNo.hoaDonVanCanNhac(snapshot)));
    }

    @Test
    void suaHocPhiMoiBuoiGhiNguoiThucHienVaGiaTriTruocSau() throws Exception {
        UUID admin = UUID.randomUUID();
        scoped(() -> { taiKhoan(admin, "CENTER_ADMIN"); return null; });
        for (String fee : List.of("90000.25", "90000.25", "-1")) {
            mvc.perform(put("/api/lop/{id}", lop).with(as(admin, "CENTER_ADMIN", tenant))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                            {"tenLop":"Lớp kiểm thử","hocPhiMoiBuoi":%s,"giaoVienId":"%s"}
                            """.formatted(fee, teacher)))
                    .andExpect(fee.equals("-1") ? status().isBadRequest() : status().isOk());
        }
        mvc.perform(get("/api/audit-log").param("hanhDong", "SUA_HOC_PHI_MOI_BUOI").with(as(admin, "CENTER_ADMIN", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].nguoiThucHienId").value(admin.toString()))
                .andExpect(jsonPath("$.items[0].doiTuongId").value(lop.toString()))
                .andExpect(jsonPath("$.items[0].duLieuCu.hocPhiMoiBuoi").value(0))
                .andExpect(jsonPath("$.items[0].duLieuMoi.hocPhiMoiBuoi").value(90000.25));
    }

    @Test
    void gioiHanXuatVaQuanHeTheoTenantVaVaiTro() throws Exception {
        UUID external = UUID.randomUUID();
        var actor = as(UUID.randomUUID(), "CENTER_ADMIN", external);
        for (String route : List.of("/api/audit-log/xuat?dinhDang=json",
                "/api/bao-cao/doanh-thu/xuat-excel")) {
            for (String role : List.of("TEACHER", "PARENT")) {
                mvc.perform(get(route).with(as(UUID.randomUUID(), role, tenant)))
                        .andExpect(status().isForbidden());
            }
        }
        mvc.perform(delete("/api/lop/{id}", lop).with(actor)).andExpect(status().isBadRequest());
        UUID ghiDanh = scoped(() -> jdbc.queryForObject("SELECT id FROM ghi_danh", UUID.class));
        mvc.perform(delete("/api/ghi-danh/{id}", ghiDanh).with(actor)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/phu-huynh/hoa-don").with(as(parent, "PARENT", external)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/phu-huynh/diem-danh").with(as(otherParent, "PARENT", tenant)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/hoc-vien").with(as(teacher, "TEACHER", tenant)))
                .andExpect(status().isForbidden());
        assertEquals(2, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM lop", Integer.class)));
        assertEquals(1, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM ghi_danh", Integer.class)));
        assertEquals(1, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM hoa_don_hoc_phi", Integer.class)));
        assertEquals(0, scoped(() -> jdbc.queryForObject("SELECT count(*) FROM nhat_ky_kiem_toan", Integer.class)));
    }

    private <T> T scoped(Supplier<T> truyVan) {
        TenantContext.set(tenant);
        try {
            return tx.execute(s -> truyVan.get());
        } finally {
            TenantContext.clear();
        }
    }

    private static List<Integer> dongThoi(Callable<Integer> task) throws Exception {
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        try (var workers = Executors.newFixedThreadPool(2)) {
            Callable<Integer> synchronizedTask = () -> {
                ready.countDown();
                assertTrue(start.await(10, TimeUnit.SECONDS));
                return task.call();
            };
            var first = workers.submit(synchronizedTask);
            var second = workers.submit(synchronizedTask);
            assertTrue(ready.await(10, TimeUnit.SECONDS));
            start.countDown();
            return List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS));
        }
    }


    private void taiKhoan(UUID id, String role) {
        jdbc.update("INSERT INTO tai_khoan(id, tenant_id, keycloak_sub, ho_ten, vai_tro) VALUES (?, ?, ?, 'Kiểm thử', ?)",
                id, tenant, id.toString(), role);
    }

    private void lop(UUID id, UUID buoiId, UUID giaoVien) {
        jdbc.update("INSERT INTO lop(id, tenant_id, ten_lop, giao_vien_id) VALUES (?, ?, 'Lớp kiểm thử', ?)", id, tenant, giaoVien);
        jdbc.update("""
                INSERT INTO buoi_hoc(id, tenant_id, lop_id, ngay_hoc, gio_bat_dau, gio_ket_thuc)
                VALUES (?, ?, ?, ?, TIME '09:00', TIME '10:00')
                """, buoiId, tenant, id, ngay);
    }

    private RequestPostProcessor as(UUID sub, String role, UUID tenantId) {
        return jwt().jwt(j -> j.subject(sub.toString()).claim("tenant_id", tenantId.toString()))
                .authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }
}
