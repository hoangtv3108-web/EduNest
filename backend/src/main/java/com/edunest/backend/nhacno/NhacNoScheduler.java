package com.edunest.backend.nhacno;

import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.tenant.TenantLister;
import com.edunest.backend.util.ThoiGianVN;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Quét hàng đợi theo tenant với điều kiện gửi riêng cho từng trung tâm. */
@Component
@ConditionalOnProperty(name = "edunest.nhac-no.bat-tu-dong", havingValue = "true")
public class NhacNoScheduler {

    private static final Logger log = LoggerFactory.getLogger(NhacNoScheduler.class);

    private final TenantLister tenantLister;
    private final NhacNoService nhacNoService;

    public NhacNoScheduler(TenantLister tenantLister, NhacNoService nhacNoService) {
        this.tenantLister = tenantLister;
        this.nhacNoService = nhacNoService;
    }

    @Scheduled(cron = "${edunest.nhac-no.cron:0 */5 * * * *}", zone = "Asia/Ho_Chi_Minh")
    public void chayHangNgay() {
        TenantContext.clear();
        LocalDate homNay = ThoiGianVN.homNay();
        long started = System.nanoTime();
        List<UUID> tenants = tenantLister.layTenantDangHoatDong();
        int errors = 0;
        long created = 0;
        long processed = 0;
        for (UUID tenantId : tenants) {
            TenantContext.set(tenantId);
            try {
                var result = nhacNoService.quetVaNhac(homNay);
                created += result.soHoaDonDenHan();
                processed += result.soLuotXuLy();
            } catch (RuntimeException e) {
                errors++;
                log.error("Quét nhắc nợ lỗi cho tenant {} loại lỗi {}", tenantId, e.getClass().getSimpleName());
            } finally {
                TenantContext.clear();
            }
        }
        log.info("NhacNoScheduler tenants={} errors={} events_created={} attempts_processed={} duration_ms={}",
                tenants.size(), errors, created, processed, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started));
    }
}
