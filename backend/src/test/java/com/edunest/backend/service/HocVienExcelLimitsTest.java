package com.edunest.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import com.edunest.backend.repository.HocVienRepository;
import com.edunest.backend.repository.PhuHuynhRepository;
import com.edunest.backend.tenant.TenantContext;
import java.io.ByteArrayOutputStream;
import java.util.UUID;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

class HocVienExcelLimitsTest {
    @ParameterizedTest
    @CsvSource({"250,1,true", "250,249,true", "250,250,true", "250,251,false", "250,9900,false",
            "250,10001,false", "10000,251,true", "10000,9900,true", "10000,10001,false"})
    void doiChieuBienHaiProfile(int max, int count, boolean accepted) throws Exception {
        var workbook = fixture(count);
        var student = mock(HocVienRepository.class);
        var parent = mock(PhuHuynhRepository.class);
        var jdbc = mock(JdbcClient.class);
        var service = new HocVienExcelService(parent, student, jdbc, mock(TransactionTemplate.class), max);
        if (accepted) {
            assertEquals(count, service.previewExcel(workbook).getSoDongHopLe());
        } else {
            assertEquals(400, assertThrows(ResponseStatusException.class,
                    () -> service.previewExcel(workbook)).getStatusCode().value());
            TenantContext.set(UUID.randomUUID());
            try {
                assertEquals(400, assertThrows(ResponseStatusException.class,
                        () -> service.importExcel(workbook)).getStatusCode().value());
            } finally {
                TenantContext.clear();
            }
        }
        verifyNoInteractions(student, parent, jdbc);
    }

    private MockMultipartFile fixture(int count) throws Exception {
        try (var book = new XSSFWorkbook(); var buffer = new ByteArrayOutputStream()) {
            var sheet = book.createSheet();
            var headers = new String[]{"Họ tên PH", "SĐT Zalo", "Email", "Họ tên Học Viên", "Ngày sinh (dd/MM/yyyy)"};
            var header = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) header.createCell(i).setCellValue(headers[i]);
            for (int i = 1; i <= count; i++) {
                var row = sheet.createRow(i);
                row.createCell(0).setCellValue("Phụ huynh fixture");
                row.createCell(1).setCellValue("0000000001");
                row.createCell(3).setCellValue("Học viên fixture " + i);
            }
            book.write(buffer);
            return new MockMultipartFile("file", "fixture.xlsx", "application/octet-stream", buffer.toByteArray());
        }
    }
}
