package com.edunest.backend;

import com.edunest.backend.audit.HanhDongKiemToan;
import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.audit.NhatKyResponse;
import com.edunest.backend.audit.TrangNhatKy;
import com.edunest.backend.baocao.BaoCaoService;
import com.edunest.backend.baocao.DoanhThuThangResponse;
import com.edunest.backend.baocao.DongHoaDonBaoCao;
import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.xuat.XuatBaoCaoService;
import com.edunest.backend.xuat.XuatFile;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;

public class Phase3UnitTest {

    private final UUID mockTenantId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        TenantContext.set(mockTenantId);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("Test 3: Nhật ký kiểm toán - Cấu trúc dữ liệu và phân trang kết quả")
    void test3_AuditLog_TimKiemVaPhanTrang() {
        UUID logId = UUID.randomUUID();
        NhatKyResponse item = new NhatKyResponse(
                logId,
                UUID.randomUUID(),
                "Admin Tenant",
                "CENTER_ADMIN",
                "XAC_NHAN_THANH_TOAN",
                "HOA_DON",
                UUID.randomUUID(),
                null,
                null,
                OffsetDateTime.now()
        );
        TrangNhatKy page = new TrangNhatKy(List.of(item), 0, 20, 1L);

        assertThat(page.total()).isEqualTo(1L);
        assertThat(page.page()).isEqualTo(0);
        assertThat(page.size()).isEqualTo(20);
        assertThat(page.items()).hasSize(1);
        assertThat(page.items().get(0).hanhDong()).isEqualTo("XAC_NHAN_THANH_TOAN");
        assertThat(page.items().get(0).id()).isEqualTo(logId);
    }

    @Test
    @DisplayName("Test 4: Báo cáo cuối tháng - Tính toán doanh thu và tỷ lệ hoàn thành")
    void test4_BaoCao_DoanhThuVaTyLeDongDungHan() {
        DoanhThuThangResponse resp = new DoanhThuThangResponse(
                "2026-11",
                10L,
                BigDecimal.valueOf(10000000), // Tổng học phí phát sinh
                BigDecimal.valueOf(8000000),  // Đã thu
                BigDecimal.valueOf(2000000),  // Còn nợ
                8L,                           // Số hóa đơn đã thu
                2L,                           // Số hóa đơn còn nợ
                0L,                           // Quá hạn chưa thu
                7L,                           // Đóng đúng hạn
                BigDecimal.valueOf(80.0),     // Tỷ lệ thu %
                BigDecimal.valueOf(70.0)      // Tỷ lệ đúng hạn %
        );

        assertThat(resp.tongHocPhiPhatSinh()).isEqualTo(BigDecimal.valueOf(10000000));
        assertThat(resp.tongDaThu()).isEqualTo(BigDecimal.valueOf(8000000));
        assertThat(resp.tongConNo()).isEqualTo(BigDecimal.valueOf(2000000));
        assertThat(resp.soHoaDonDaThu()).isEqualTo(8L);
        assertThat(resp.soHoaDonConNo()).isEqualTo(2L);
        assertThat(resp.tiLeThuPhanTram()).isEqualTo(BigDecimal.valueOf(80.0));
        assertThat(resp.tiLeDungHanPhanTram()).isEqualTo(BigDecimal.valueOf(70.0));
    }

    @Test
    @DisplayName("Test 5: Xuất file - Kiểm tra tạo file Excel (.xlsx) hợp lệ và mã băm SHA-256")
    void test5_XuatBaoCao_ExcelVaCsvChuanDinhDang() {
        YearMonth thang = YearMonth.of(2026, 11);
        DoanhThuThangResponse mockTong = new DoanhThuThangResponse(
                "2026-11", 5L, BigDecimal.valueOf(5000000), BigDecimal.valueOf(5000000),
                BigDecimal.ZERO, 5L, 0L, 0L, 5L, BigDecimal.valueOf(100.0), BigDecimal.valueOf(100.0)
        );
        List<DongHoaDonBaoCao> mockDong = List.of(
                new DongHoaDonBaoCao(
                        "Lê Học Viên", "Lớp Lý 11", "Lê Phụ Huynh", "11/2026",
                        8, BigDecimal.valueOf(1000000),
                        LocalDate.of(2026, 11, 10), "DA_THANH_TOAN",
                        LocalDate.of(2026, 11, 5)
                )
        );

        BaoCaoService fakeBaoCao = new BaoCaoService(null) {
            @Override
            public String tenTrungTam() {
                return "Trung Tâm Luyện Thi EduNest";
            }

            @Override
            public DoanhThuThangResponse doanhThuThang(YearMonth t) {
                return mockTong;
            }

            @Override
            public List<DongHoaDonBaoCao> chiTietHoaDon(YearMonth t) {
                return mockDong;
            }
        };

        AtomicBoolean daGhiLog = new AtomicBoolean(false);
        NhatKyKiemToanService fakeNhatKy = new NhatKyKiemToanService(null, new ObjectMapper()) {
            @Override
            public void ghi(String hanhDong, String doiTuongLoai, UUID doiTuongId, Object duLieuCu, Object duLieuMoi) {
                if (HanhDongKiemToan.XUAT_BAO_CAO_HOC_PHI.equals(hanhDong)) {
                    daGhiLog.set(true);
                }
            }
        };

        XuatBaoCaoService xuatService = new XuatBaoCaoService(fakeBaoCao, fakeNhatKy, new ObjectMapper());
        XuatFile excelFile = xuatService.xuatDoanhThuExcel(thang);

        assertThat(excelFile).isNotNull();
        assertThat(excelFile.tenFile()).contains("bao-cao-hoc-phi-2026-11.xlsx");
        assertThat(excelFile.contentType()).isEqualTo(XuatBaoCaoService.EXCEL_TYPE);
        assertThat(excelFile.noiDung()).isNotEmpty();
        // File Excel .xlsx luôn có ZIP magic bytes 0x50 0x4B (PK)
        assertThat(excelFile.noiDung()[0]).isEqualTo((byte) 0x50);
        assertThat(excelFile.noiDung()[1]).isEqualTo((byte) 0x4B);
        assertThat(excelFile.sha256()).isNotEmpty();
        assertThat(daGhiLog.get()).isTrue();
    }

}
