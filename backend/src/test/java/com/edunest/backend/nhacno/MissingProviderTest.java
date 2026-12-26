package com.edunest.backend.nhacno;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.mail.javamail.JavaMailSender;

class MissingProviderTest {
    @Test
    void smtpChuaCauHinhBaoLoi() {
        var channel = new EmailKenhNhacNo(new StaticListableBeanFactory().getBeanProvider(JavaMailSender.class),
                new NhacNoProperties(new NhacNoProperties.Email("billing@example.invalid")), "");
        assertThat(channel.ready()).isFalse();
        assertThrows(IllegalStateException.class, () -> channel.sendFallback("billing@example.invalid", null));
    }

    @Test
    void smsChuaCauHinhTraLoiThatBai() {
        var channel = new TwilioSmsProvider(new SmsConfig(false, false, false, "twilio", "", "", "", ""));
        assertThat(channel.ready()).isFalse();
        assertThat(channel.submit("+84912345678", "Fixture").state()).isEqualTo(SmsProvider.State.FAILED);
    }
}
