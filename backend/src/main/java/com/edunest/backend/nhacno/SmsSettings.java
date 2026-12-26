package com.edunest.backend.nhacno;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.HashSet;
import java.util.List;

public record SmsSettings(
        boolean enabled, boolean emailFallback,
        @NotEmpty @Size(max = 8) List<@NotNull @Min(-30) @Max(30) Integer> offsets,
        @NotNull LocalTime from, @NotNull LocalTime until,
        @Min(1) @Max(10000) int dailySegments,
        @Min(1) @Max(100000) int monthlySegments,
        @Min(1) @Max(10) int perInvoice,
        @Min(0) @Max(5) int retries,
        @DecimalMin("0.01") @Digits(integer=12, fraction=2) BigDecimal unitPriceVnd,
        @DecimalMin("0.01") @Digits(integer=14, fraction=2) BigDecimal monthlyBudgetVnd,
        @NotNull String upcoming, @NotNull String due, @NotNull String overdue) {

    static SmsSettings defaults() {
        return new SmsSettings(false, false, List.of(-3), LocalTime.of(8, 0), LocalTime.of(19, 0),
                20, 200, 1, 2, null, null,
                "{brand} Hoc phi sap den han. Quy phu huynh vui long kiem tra tai cong thong tin trung tam.",
                "{brand} Hom nay la han dong hoc phi. Vui long kiem tra tai cong thong tin trung tam.",
                "{brand} Hoc phi da qua han. Quy phu huynh vui long lien he trung tam.");
    }

    void validatePolicy() {
        if (!until.isAfter(from) || from.isBefore(LocalTime.of(8, 0)) || until.isAfter(LocalTime.of(20, 0))
                || monthlySegments < dailySegments || new HashSet<>(offsets).size() != offsets.size()
                || (monthlyBudgetVnd != null && unitPriceVnd == null)
                || !SmsText.permitted(upcoming) || !SmsText.permitted(due) || !SmsText.permitted(overdue)) {
            throw new IllegalArgumentException("Lịch, giới hạn hoặc mẫu SMS không hợp lệ");
        }
    }

    String template(int offset) {
        return offset < 0 ? upcoming : offset == 0 ? due : overdue;
    }

    boolean openAt(LocalTime now) {
        return !now.isBefore(from) && now.isBefore(until);
    }
}
