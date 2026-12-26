package com.edunest.backend.nhacno;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "edunest.nhac-no")
public record NhacNoProperties(@DefaultValue Email email) {
    public record Email(@DefaultValue("no-reply@edunest.local") String tuDiaChi) {}
}
