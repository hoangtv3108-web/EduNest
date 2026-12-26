package com.edunest.backend.nhacno;

import java.math.BigDecimal;

public interface SmsProvider {
    enum State { SUBMITTED, SENT, DELIVERED, RETRY_PENDING, FAILED, UNKNOWN }

    record Result(State state, String messageId, String code, Integer segments, BigDecimal price, String currency) {
        static Result of(State state, String code) {
            return new Result(state, null, code, null, null, null);
        }
    }

    boolean ready();
    Result submit(String phone, String text);
    Result status(String messageId);
}
