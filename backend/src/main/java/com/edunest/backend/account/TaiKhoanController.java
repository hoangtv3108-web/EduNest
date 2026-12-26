package com.edunest.backend.account;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tai-khoan")
public class TaiKhoanController {
    private final QuanLyTaiKhoan accounts;

    public TaiKhoanController(QuanLyTaiKhoan accounts) {
        this.accounts = accounts;
    }

    public record CapResponse(UUID id) {}
    public record LienKetRequest(@NotEmpty @Size(max = 25) List<@NotNull UUID> hocVienIds) {}
    public record KhoaRequest(@NotNull Boolean khoa) {}

    @GetMapping
    public List<QuanLyTaiKhoan.DanhSach> danhSach() { return accounts.danhSach(); }

    @GetMapping("/giao-vien")
    public List<QuanLyTaiKhoan.LuaChon> giaoVien() { return accounts.giaoVien(); }

    @GetMapping("/hoc-vien-lien-ket")
    public List<QuanLyTaiKhoan.LuaChon> hocVien() { return accounts.hocVienCoNguoiLienHe(); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CapResponse cap(@Valid @RequestBody QuanLyTaiKhoan.CapMoi request) {
        return new CapResponse(accounts.cap(request));
    }

    @PostMapping("/{id}/hoc-vien")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void lienKet(@PathVariable UUID id, @Valid @RequestBody LienKetRequest request) {
        accounts.ganHocVien(id, request.hocVienIds());
    }

    @PostMapping("/{id}/loi-moi")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void moi(@PathVariable UUID id) { accounts.guiEmail(id, false); }

    @PostMapping("/{id}/dat-lai-mat-khau")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void datLai(@PathVariable UUID id) { accounts.guiEmail(id, true); }

    @PutMapping("/{id}/khoa")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void khoa(@PathVariable UUID id, @Valid @RequestBody KhoaRequest request) {
        accounts.doiKhoa(id, request.khoa());
    }
}
