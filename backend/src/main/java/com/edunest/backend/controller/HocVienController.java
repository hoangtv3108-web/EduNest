package com.edunest.backend.controller;

import com.edunest.backend.dto.ExcelPreviewResponse;
import com.edunest.backend.dto.HocVienChiTietResponse;
import com.edunest.backend.dto.ImportExcelResponse;
import com.edunest.backend.service.HocVienExcelService;
import com.edunest.backend.service.HocVienHoSoService;
import com.edunest.backend.service.HocVienPageService;
import com.edunest.backend.util.UploadGuard;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.net.URI;
import java.util.UUID;

@RestController
@RequestMapping("/api/hoc-vien")
public class HocVienController {

    private final HocVienExcelService hocVienExcelService;
    private final HocVienPageService hocVienPageService;
    private final HocVienHoSoService hoSo;

    public HocVienController(HocVienExcelService hocVienExcelService, HocVienPageService hocVienPageService,
            HocVienHoSoService hoSo) {
        this.hocVienExcelService = hocVienExcelService;
        this.hocVienPageService = hocVienPageService;
        this.hoSo = hoSo;
    }

    @PostMapping
    public ResponseEntity<HocVienHoSoService.HoSo> tao(@Valid @RequestBody HocVienHoSoService.HoSoRequest request) {
        var created = hoSo.tao(request);
        return ResponseEntity.created(URI.create("/api/hoc-vien/" + created.id())).body(created);
    }

    @GetMapping("/{id}")
    public ResponseEntity<HocVienHoSoService.HoSo> chiTiet(@PathVariable UUID id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(hoSo.chiTiet(id));
    }

    @PutMapping("/{id}")
    public HocVienHoSoService.HoSo capNhat(@PathVariable UUID id, @Valid @RequestBody HocVienHoSoService.HoSoRequest request) {
        return hoSo.capNhat(id, request);
    }

    @PatchMapping("/{id}/trang-thai")
    public HocVienHoSoService.HoSo doiTrangThai(@PathVariable UUID id,
            @Valid @RequestBody HocVienHoSoService.TrangThaiRequest request) {
        return hoSo.doiTrangThai(id, request.luuTru());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void xoa(@PathVariable UUID id) {
        hoSo.xoa(id);
    }

    /**
     * API xem trước dữ liệu từ file Excel (.xlsx).
     */
    @PostMapping(value = "/excel/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ExcelPreviewResponse> previewExcel(@RequestParam("file") MultipartFile file) {
        UploadGuard.kiemTraExcel(file);
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        ExcelPreviewResponse preview = hocVienExcelService.previewExcel(file);
        return ResponseEntity.ok(preview);
    }

    /**
     * API nhập chính thức học viên từ file Excel vào database.
     */
    @PostMapping(value = "/excel/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImportExcelResponse> importExcel(@RequestParam("file") MultipartFile file) {
        UploadGuard.kiemTraExcel(file);
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        ImportExcelResponse response = hocVienExcelService.importExcel(file);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/excel/import-status")
    public ResponseEntity<ExcelImportStatus> kiemTraNhapExcel(@Valid @RequestBody ExcelImportLookup request) {
        boolean committed = hocVienExcelService.kiemTraBienNhanNhap(request.sha256());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new ExcelImportStatus(committed ? "COMMITTED" : "NOT_CONFIRMED",
                        committed ? new ExcelImportReceipt(request.sha256()) : null));
    }

    public record ExcelImportLookup(@NotBlank @Pattern(regexp = "[0-9a-f]{64}") String sha256) {}
    public record ExcelImportStatus(String status, ExcelImportReceipt receipt) {}
    public record ExcelImportReceipt(String sha256) {}

    @GetMapping("/excel/limits")
    public ExcelImportLimits excelImportLimits() {
        return new ExcelImportLimits(hocVienExcelService.maxDataRows());
    }

    public record ExcelImportLimits(int maxDataRows) {}

    /**
     * API lấy danh sách học viên hiện có trong trung tâm.
     */
    @GetMapping(params = "!page")
    public ResponseEntity<List<HocVienChiTietResponse>> layDanhSachHocVien() {
        return ResponseEntity.ok(hocVienExcelService.layDanhSachHocVien());
    }

    @GetMapping(params = "page")
    public HocVienPageService.StudentPage layTrangHocVien(
            @RequestParam int page, @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "name") HocVienPageService.Sort sort,
            @RequestParam(defaultValue = "asc") HocVienPageService.Direction dir,
            @RequestParam(required = false) Boolean luuTru, @RequestParam(required = false) UUID lopId) {
        return loadPage(page, size, "", sort, dir, luuTru, lopId);
    }

    // Search terms can contain names and contact details, so keep them out of request URLs.
    @PostMapping("/search")
    public HocVienPageService.StudentPage timHocVien(@RequestBody StudentSearch search) {
        return loadPage(search.page(), search.size() == null ? 10 : search.size(),
                search.q() == null ? "" : search.q().strip(),
                search.sort() == null ? HocVienPageService.Sort.name : search.sort(),
                search.dir() == null ? HocVienPageService.Direction.asc : search.dir(), search.luuTru(), search.lopId());
    }

    private HocVienPageService.StudentPage loadPage(int page, int size, String query,
            HocVienPageService.Sort sort, HocVienPageService.Direction dir, Boolean luuTru, UUID lopId) {
        if (page < 0 || size < 1 || size > 100 || query.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tham số phân trang hoặc tìm kiếm không hợp lệ.");
        }
        return hocVienPageService.list(page, size, query, sort, dir, luuTru, lopId);
    }

    public record StudentSearch(int page, Integer size, String q, HocVienPageService.Sort sort,
                                HocVienPageService.Direction dir, Boolean luuTru, UUID lopId) {}

    /**
     * API lấy danh sách học viên KHẢ DỤNG để ghi danh (chưa theo học lớp nào).
     */
    @GetMapping("/kha-dung-ghi-danh")
    public ResponseEntity<List<HocVienChiTietResponse>> layDanhSachHocVienKhaDung() {
        return ResponseEntity.ok(hocVienExcelService.layDanhSachHocVienKhaDung());
    }
}

