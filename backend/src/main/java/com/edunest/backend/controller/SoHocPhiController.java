package com.edunest.backend.controller;

import com.edunest.backend.service.SoHocPhiService;
import com.edunest.backend.service.SoHocPhiService.*;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/hoa-don/so-hoc-phi")
public class SoHocPhiController {
    private final SoHocPhiService service;
    public SoHocPhiController(SoHocPhiService service) { this.service = service; }

    @GetMapping("/ky") public List<Ky> ky() { return service.cacKy(); }
    @PostMapping("/ky") public Ky mo(@RequestBody MoKy body) { return service.mo(body); }
    @PostMapping("/ky/{thang}/khoa") public Ky khoa(@PathVariable LocalDate thang) { return service.khoa(thang); }
    @GetMapping("/ky/{thang}/so") public com.fasterxml.jackson.databind.JsonNode so(@PathVariable LocalDate thang) {
        return service.soThang(thang);
    }
    @PostMapping("/phat-hanh") public List<HoaDon> phatHanh(@RequestBody PhatHanh body) { return service.phatHanh(body); }
    @GetMapping public List<HoaDon> danhSach() { return service.danhSach(); }
    @GetMapping("/{id}") public ChiTiet chiTiet(@PathVariable UUID id) { return service.chiTiet(id, null); }
    @PostMapping("/{id}/giao-dich") public ChungTu ghi(@PathVariable UUID id, @RequestBody ButToan body) {
        return service.ghi(id, body);
    }
}
