package com.edunest.backend.controller;

import com.edunest.backend.service.LichSignatureService;
import com.edunest.backend.service.LichSignatureService.*;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/lich")
public class LichSignatureController {
    private final LichSignatureService lich;

    public LichSignatureController(LichSignatureService lich) { this.lich = lich; }

    @GetMapping
    public List<Session> calendar(@RequestParam LocalDate tu, @RequestParam LocalDate den) {
        return lich.calendar(tu, den);
    }

    @GetMapping("/can-hoc-bu")
    public List<Session> backlog(@RequestParam LocalDate tu, @RequestParam LocalDate den,
                                 @RequestParam(defaultValue = "false") boolean caDaXep) {
        return lich.backlog(tu, den, caDaXep);
    }

    @GetMapping("/dinh-ky/{id}")
    public Rule rule(@PathVariable UUID id) { return lich.rule(id); }

    @PostMapping("/dinh-ky/xem-truoc")
    public Preview preview(@RequestParam(required = false) UUID quyTac, @RequestBody Pattern pattern) {
        return lich.preview(quyTac, pattern);
    }

    @PostMapping("/dinh-ky")
    public Result create(@RequestBody Commit request) { return lich.commit(null, request); }

    @PutMapping("/dinh-ky/{id}")
    public Result update(@PathVariable UUID id, @RequestBody Commit request) { return lich.commit(id, request); }

    @GetMapping("/buoi/{id}")
    public Session detail(@PathVariable UUID id) { return lich.detail(id); }

    @PutMapping("/buoi/{id}")
    public Session move(@PathVariable UUID id, @RequestBody Change change) { return lich.move(id, change); }

    @PostMapping("/buoi/{id}/huy")
    public Session cancel(@PathVariable UUID id, @RequestBody Cancel request) { return lich.cancel(id, request); }

    @PostMapping("/buoi/{id}/hoc-bu/xem-truoc")
    public Occurrence previewMakeup(@PathVariable UUID id, @RequestBody Change change) {
        return lich.previewMakeup(id, change);
    }

    @PostMapping("/buoi/{id}/hoc-bu")
    public Session makeup(@PathVariable UUID id, @RequestBody Change change) { return lich.makeup(id, change); }

    @ExceptionHandler(PreviewChanged.class)
    public ResponseEntity<Map<String, Object>> onPreviewChanged(PreviewChanged error) {
        return ResponseEntity.status(409).body(Map.of("message", error.getMessage(), "preview", error.preview()));
    }
}
