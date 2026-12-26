package com.edunest.backend.nhacno;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "edunest.notification")
public record SmsConfig(
        @DefaultValue("false") boolean enabled,
        @DefaultValue("false") boolean smsEnabled,
        @DefaultValue("false") boolean emailFallbackEnabled,
        @DefaultValue("twilio") String provider,
        String accountSid,
        String apiKey,
        String apiSecret,
        String brandname) {

    boolean twilioReady() {
        return enabled && smsEnabled && "twilio".equalsIgnoreCase(provider)
                && accountSid != null && accountSid.matches("AC[0-9a-fA-F]{32}")
                && apiKey != null && apiKey.matches("SK[0-9a-fA-F]{32}")
                && apiSecret != null && !apiSecret.isBlank()
                && brandname != null && brandname.matches("(?=.*[A-Za-z])[A-Za-z0-9 ]{1,11}")
                && brandname.equals(brandname.strip());
    }

    String displayBrand() {
        return twilioReady() ? brandname : "EduNest";
    }

    @Override
    public String toString() {
        return "SmsConfig[enabled=" + enabled + ", smsEnabled=" + smsEnabled + "]";
    }
}
