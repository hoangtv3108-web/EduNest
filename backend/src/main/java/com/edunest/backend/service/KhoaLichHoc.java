package com.edunest.backend.service;

import com.edunest.backend.tenant.TenantContext;
import java.util.Objects;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class KhoaLichHoc {
    private final JdbcClient jdbc;

    public KhoaLichHoc(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Serialize calendar, assignment, attendance and invoice writes within one center.
    @Transactional(propagation = Propagation.MANDATORY)
    public void khoaTrungTam() {
        String key = "edunest.calendar:" + Objects.requireNonNull(TenantContext.get());
        jdbc.sql("SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(:key, 0))")
                .param("key", key).query(Integer.class).single();
    }
}
