package com.edunest.backend.nhacno;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.tenant.TenantLister;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SchedulerTenantScopeTest {

    @Test
    void clearsScopeBetweenTenantJobsEvenAfterFailure() {
        TenantLister lister = mock(TenantLister.class);
        NhacNoService reminders = mock(NhacNoService.class);
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        List<UUID> calls = new ArrayList<>();
        when(lister.layTenantDangHoatDong()).thenAnswer(invocation -> {
            assertThat(TenantContext.get()).isNull();
            return List.of(first, second);
        });
        when(reminders.quetVaNhac(any())).thenAnswer(invocation -> {
            UUID current = TenantContext.get();
            calls.add(current);
            if (first.equals(current)) throw new IllegalStateException("fixture");
            return new KetQuaQuetNhacNo(0, 0, 0, 0, 0, 0);
        });

        TenantContext.set(UUID.randomUUID());
        try {
            new NhacNoScheduler(lister, reminders).chayHangNgay();
            assertThat(calls).containsExactly(first, second);
            assertThat(TenantContext.get()).isNull();
        } finally {
            TenantContext.clear();
        }
    }
}
