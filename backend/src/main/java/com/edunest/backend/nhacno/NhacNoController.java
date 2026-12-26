package com.edunest.backend.nhacno;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/nhac-no")
public class NhacNoController {
    private final NhacNoService service;

    public NhacNoController(NhacNoService service) {
        this.service = service;
    }

    @PostMapping({"/chay-ngay", "/chay-thu"})
    public KetQuaQuetNhacNo chayThu() {
        return service.dryScan();
    }

    @GetMapping("/lich-su")
    public List<LichSuNhacNoResponse> lichSu(@RequestParam(defaultValue = "50") int gioiHan) {
        return service.layLichSu(gioiHan);
    }

    @GetMapping("/thong-bao")
    public List<Map<String, Object>> events() {
        return service.history();
    }

    @GetMapping("/tong-quan")
    public NhacNoService.Overview overview() {
        return service.overview();
    }

    @GetMapping("/cai-dat")
    public NhacNoService.SettingsView settings() {
        return service.settings();
    }

    @PutMapping("/cai-dat")
    public NhacNoService.SettingsView settings(@Valid @RequestBody SmsSettings settings) {
        return service.settings(settings);
    }

    public record Consent(boolean phoneConfirmed, boolean emailApproved) {}

    @GetMapping("/nguoi-nhan/{id}")
    public NhacNoService.ContactView recipient(@PathVariable UUID id) {
        return service.contact(id);
    }

    @PutMapping("/nguoi-nhan/{id}")
    public NhacNoService.ContactView consent(@PathVariable UUID id, @RequestBody Consent consent) {
        return service.consent(id, consent.phoneConfirmed(), consent.emailApproved());
    }

    @GetMapping("/hoa-don/{id}/xem-truoc")
    public NhacNoService.Preview preview(@PathVariable UUID id) {
        return service.preview(id);
    }

    public record Confirmation(String fingerprint) {}

    @PostMapping("/hoa-don/{id}/yeu-cau")
    public ResponseEntity<Map<String, Boolean>> manual(@PathVariable UUID id, @RequestBody Confirmation confirmation) {
        boolean created = service.manual(id, confirmation.fingerprint());
        if (!created) throw new ResponseStatusException(HttpStatus.CONFLICT, "Mốc nhắc đã có yêu cầu hoặc hóa đơn đạt giới hạn");
        return ResponseEntity.accepted().body(Map.of("queued", true));
    }

    @PostMapping("/thong-bao/{id}/huy")
    public ResponseEntity<Void> cancel(@PathVariable UUID id) {
        if (!service.cancel(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo có thể hủy");
        return ResponseEntity.noContent().build();
    }
}
