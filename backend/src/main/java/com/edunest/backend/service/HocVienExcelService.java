package com.edunest.backend.service;

import com.edunest.backend.dto.*;
import com.edunest.backend.entity.HocVien;
import com.edunest.backend.entity.PhuHuynh;
import com.edunest.backend.repository.HocVienRepository;
import com.edunest.backend.repository.PhuHuynhRepository;
import com.edunest.backend.tenant.TenantContext;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.*;

@Service
public class HocVienExcelService {

    private final PhuHuynhRepository phuHuynhRepository;
    private final HocVienRepository hocVienRepository;
    private final JdbcClient jdbc;
    private final TransactionTemplate transactions;
    private final int maxDataRows;
    private static final int WORKBOOK_ROW_CEILING = 10_000;
    private static final List<String> TIEU_DE = List.of(
            "Họ tên PH", "SĐT Zalo", "Email", "Họ tên Học Viên", "Ngày sinh (dd/MM/yyyy)");

    private static final DateTimeFormatter[] DATE_FORMATTERS = new DateTimeFormatter[]{
            DateTimeFormatter.ISO_LOCAL_DATE,
            DateTimeFormatter.ofPattern("d/M/uuuu").withResolverStyle(ResolverStyle.STRICT)
    };

    public HocVienExcelService(PhuHuynhRepository phuHuynhRepository, HocVienRepository hocVienRepository,
            JdbcClient jdbc, TransactionTemplate transactions,
            @Value("${edunest.excel.max-data-rows:10000}") int maxDataRows) {
        if (maxDataRows < 1 || maxDataRows > WORKBOOK_ROW_CEILING) {
            throw new IllegalArgumentException("edunest.excel.max-data-rows phải nằm trong khoảng 1–10000");
        }
        this.phuHuynhRepository = phuHuynhRepository;
        this.hocVienRepository = hocVienRepository;
        this.jdbc = jdbc;
        this.transactions = transactions;
        this.maxDataRows = maxDataRows;
    }

    public int maxDataRows() { return maxDataRows; }

    /**
     * Đọc file Excel và trả về danh sách xem trước (Preview) kèm trạng thái hợp lệ.
     * Không ghi dữ liệu vào CSDL.
     */
    public ExcelPreviewResponse previewExcel(MultipartFile file) {
        List<ExcelPreviewRow> rows = new ArrayList<>();
        int validCount = 0;
        int errorCount = 0;

        try (InputStream is = file.getInputStream(); Workbook workbook = new XSSFWorkbook(is)) {
            Sheet sheet = workbook.getSheetAt(0);
            if (sheet.getLastRowNum() > WORKBOOK_ROW_CEILING) {
                throw quaGioiHanRows();
            }
            DataFormatter formatter = new DataFormatter();
            Row tieuDe = sheet.getRow(0);
            for (int c = 0; c < TIEU_DE.size(); c++) {
                if (tieuDe == null || !TIEU_DE.get(c).equalsIgnoreCase(getCellValue(tieuDe.getCell(c), formatter).strip())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tiêu đề cột không khớp mẫu nhập học viên");
                }
            }
            Set<List<String>> dongDaDoc = new HashSet<>();

            int lastRow = sheet.getLastRowNum();
            for (int r = 1; r <= lastRow; r++) { // bỏ qua hàng tiêu đề row 0
                Row row = sheet.getRow(r);
                if (row == null || isRowEmpty(row)) continue;
                if (rows.size() == maxDataRows) throw quaGioiHanRows();

                String hoTenPhuHuynh = getCellValue(row.getCell(0), formatter).trim();
                String sdtZalo = getCellValue(row.getCell(1), formatter).trim();
                String email = getCellValue(row.getCell(2), formatter).trim();
                String hoTenHocVien = HocVienValidation.chuanHoa(getCellValue(row.getCell(3), formatter));
                String ngaySinhStr = getCellValue(row.getCell(4), formatter).trim();

                List<String> errors = new ArrayList<>();
                if (hoTenPhuHuynh.isEmpty()) errors.add("Tên phụ huynh trống");
                if (sdtZalo.isEmpty()) errors.add("SĐT/Zalo trống");
                LocalDate parsedDob = parseLocalDate(row.getCell(4), ngaySinhStr);
                errors.addAll(HocVienValidation.kiemTra(hoTenHocVien, parsedDob));
                if (!ngaySinhStr.isEmpty() && parsedDob == null) {
                    errors.add("Ngày sinh sai định dạng (chuẩn: dd/MM/yyyy)");
                }

                for (int c = 0; c < TIEU_DE.size(); c++) {
                    Cell cell = row.getCell(c);
                    if (cell != null && (cell.getCellType() == CellType.FORMULA || cell.getCellType() == CellType.ERROR)) {
                        errors.add("Dòng chứa công thức hoặc ô lỗi");
                        break;
                    }
                }
                if (errors.isEmpty() && !dongDaDoc.add(List.of(hoTenPhuHuynh, sdtZalo, email, hoTenHocVien,
                        parsedDob == null ? "" : parsedDob.toString()))) {
                    errors.add("Dòng trùng với một dòng hợp lệ trước đó");
                }
                boolean hopLe = errors.isEmpty();
                if (hopLe) validCount++; else errorCount++;

                rows.add(new ExcelPreviewRow(
                        r + 1,
                        hoTenPhuHuynh,
                        sdtZalo,
                        email,
                        hoTenHocVien,
                        parsedDob != null ? parsedDob.toString() : ngaySinhStr,
                        hopLe,
                        String.join("; ", errors)
                ));
            }
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException("Không thể đọc tệp Excel", e);
        }

        return new ExcelPreviewResponse(rows.size(), validCount, errorCount, rows);
    }

    private ResponseStatusException quaGioiHanRows() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Tệp Excel vượt quá " + maxDataRows + " dòng dữ liệu (không tính tiêu đề)");
    }

    /**
     * Nhập hàng loạt phụ huynh và học viên từ file Excel, gán tenant_id hiện tại từ TenantContext.
     */
    public ImportExcelResponse importExcel(MultipartFile file) {
        UUID tenantId = TenantContext.get();
        if (tenantId == null) {
            throw new IllegalStateException("Không xác định được tenant_id của phiên làm việc");
        }

        String hash = bamTep(file);
        if (Boolean.TRUE.equals(transactions.execute(status -> coBienNhan(tenantId, hash)))) {
            return daNhapTruocDo();
        }
        ExcelPreviewResponse preview = previewExcel(file);
        if (preview.getSoDongHopLe() == 0) {
            throw new IllegalArgumentException("Tệp Excel không có dòng học viên hợp lệ");
        }
        return transactions.execute(status -> ghiNhapExcel(tenantId, hash, preview));
    }

    private ImportExcelResponse ghiNhapExcel(UUID tenantId, String hash, ExcelPreviewResponse preview) {
        jdbc.sql("SELECT id FROM tenant WHERE id = :tenant FOR UPDATE")
                .param("tenant", tenantId).query(UUID.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Không tìm thấy trung tâm"));
        if (coBienNhan(tenantId, hash)) {
            return daNhapTruocDo();
        }

        int phuHuynhMoi = 0;
        int hocVienMoi = 0;

        for (ExcelPreviewRow row : preview.getChiTiet()) {
            if (!row.isHopLe()) continue;

            List<PhuHuynh> cungSo = phuHuynhRepository.findAllBySdtZalo(row.getSdtZalo());
            if (cungSo.size() > 1 || (cungSo.size() == 1
                    && !cungSo.getFirst().getHoTen().strip().equalsIgnoreCase(row.getHoTenPhuHuynh()))) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Số Zalo có thông tin phụ huynh mâu thuẫn tại dòng "
                        + row.getRowNumber());
            }
            PhuHuynh phuHuynh = cungSo.isEmpty() ? null : cungSo.getFirst();
            if (phuHuynh == null) {
                phuHuynh = phuHuynhRepository.save(new PhuHuynh(tenantId, row.getHoTenPhuHuynh(),
                        row.getSdtZalo(), row.getEmail().isBlank() ? null : row.getEmail()));
                phuHuynhMoi++;
            }

            LocalDate ngaySinh = row.getNgaySinh().isBlank() ? null : LocalDate.parse(row.getNgaySinh());
            hocVienRepository.save(new HocVien(tenantId, phuHuynh.getId(), row.getHoTenHocVien(), ngaySinh));
            hocVienMoi++;
        }

        jdbc.sql("INSERT INTO bien_nhan_nhap_excel (tenant_id, sha256) VALUES (:tenant, :hash)")
                .param("tenant", tenantId).param("hash", hash).update();
        return new ImportExcelResponse(phuHuynhMoi, hocVienMoi,
                String.format("Nhập thành công %d học viên và %d phụ huynh mới", hocVienMoi, phuHuynhMoi));
    }

    private ImportExcelResponse daNhapTruocDo() {
        return new ImportExcelResponse(0, 0, "Tệp này đã được nhập trước đó");
    }

    @Transactional(readOnly = true)
    public boolean kiemTraBienNhanNhap(String hash) {
        UUID tenantId = TenantContext.get();
        if (tenantId == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không xác định được trung tâm");
        }
        return coBienNhan(tenantId, hash);
    }

    private boolean coBienNhan(UUID tenantId, String hash) {
        return jdbc.sql("SELECT 1 FROM bien_nhan_nhap_excel WHERE tenant_id = :tenant AND sha256 = :hash")
                .param("tenant", tenantId).param("hash", hash).query(Integer.class).optional().isPresent();
    }

    /**
     * Lấy danh sách toàn bộ học viên kèm thông tin phụ huynh của tenant hiện tại.
     */
    @Transactional(readOnly = true)
    public List<HocVienChiTietResponse> layDanhSachHocVien() {
        return boSungLienHe(hocVienRepository.findAll());
    }

    /**
     * Lấy danh sách các học viên KHẢ DỤNG để ghi danh:
     * Loại các hồ sơ đã lưu trữ và học viên đang học ở bất kỳ lớp nào.
     */
    @Transactional(readOnly = true)
    public List<HocVienChiTietResponse> layDanhSachHocVienKhaDung() {
        return boSungLienHe(hocVienRepository.timHocVienKhaDungGhiDanh());
    }

    private List<HocVienChiTietResponse> boSungLienHe(List<HocVien> hocViens) {
        Map<UUID, PhuHuynh> phuHuynhMap = new HashMap<>();

        for (PhuHuynh ph : phuHuynhRepository.findAll()) {
            phuHuynhMap.put(ph.getId(), ph);
        }

        List<HocVienChiTietResponse> res = new ArrayList<>();
        for (HocVien hv : hocViens) {
            PhuHuynh ph = hv.getPhuHuynhId() != null ? phuHuynhMap.get(hv.getPhuHuynhId()) : null;
            var chiTiet = new HocVienChiTietResponse(
                    hv.getId(),
                    hv.getHoTen(),
                    hv.getNgaySinh(),
                    hv.getPhuHuynhId(),
                    ph != null ? ph.getHoTen() : null,
                    ph != null ? ph.getSdtZalo() : null,
                    ph != null ? ph.getEmail() : null
            );
            chiTiet.setLuuTru(hv.isLuuTru());
            res.add(chiTiet);
        }
        return res;
    }

    private String bamTep(MultipartFile file) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(file.getBytes()));
        } catch (IOException e) {
            throw new IllegalArgumentException("Không thể đọc tệp Excel", e);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private boolean isRowEmpty(Row row) {
        for (int c = row.getFirstCellNum(); c < row.getLastCellNum(); c++) {
            Cell cell = row.getCell(c);
            if (cell != null && cell.getCellType() != CellType.BLANK) return false;
        }
        return true;
    }

    private String getCellValue(Cell cell, DataFormatter formatter) {
        if (cell == null) return "";
        return formatter.formatCellValue(cell);
    }

    private LocalDate parseLocalDate(Cell cell, String text) {
        if (cell != null && cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)) {
            return cell.getLocalDateTimeCellValue().toLocalDate();
        }
        if (text == null || text.isBlank()) return null;
        for (DateTimeFormatter fmt : DATE_FORMATTERS) {
            try {
                return LocalDate.parse(text, fmt);
            } catch (DateTimeParseException ignored) {}
        }
        return null;
    }
}

