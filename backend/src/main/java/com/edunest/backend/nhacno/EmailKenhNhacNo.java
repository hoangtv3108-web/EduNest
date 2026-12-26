package com.edunest.backend.nhacno;

import jakarta.mail.MessagingException;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

@Component
class EmailKenhNhacNo {
    private static final ClassPathResource LOGO = new ClassPathResource("branding/edunest-mark.png");
    private final ObjectProvider<JavaMailSender> sender;
    private final String from;
    private final String host;

    EmailKenhNhacNo(ObjectProvider<JavaMailSender> sender, NhacNoProperties props,
            @Value("${spring.mail.host:}") String host) {
        this.sender = sender;
        this.from = props.email().tuDiaChi();
        this.host = host;
    }

    boolean ready() {
        return !host.isBlank() && ReminderContact.email(from) != null && sender.getIfAvailable() != null;
    }

    void sendFallback(String recipient, EmailNhacHocPhi content) {
        if (!ready()) throw new IllegalStateException("Chưa cấu hình SMTP");
        sender.getObject().send(message -> {
            try {
                var parts = new MimeMessageHelper(message, MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED,
                        StandardCharsets.UTF_8.name());
                parts.setFrom(from);
                parts.setTo(recipient);
                parts.setSubject(content.subject());
                parts.setText(content.plain(), content.html());
                parts.addInline(EmailNhacHocPhi.LOGO_CID, LOGO, "image/png");
            } catch (MessagingException e) {
                throw new MailPreparationException("Không tạo được email nhắc học phí", e);
            }
        });
    }
}
