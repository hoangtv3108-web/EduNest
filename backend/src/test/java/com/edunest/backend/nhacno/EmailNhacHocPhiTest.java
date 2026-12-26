package com.edunest.backend.nhacno;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.mail.Multipart;
import jakarta.mail.internet.MimeMessage;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

class EmailNhacHocPhiTest {
    private final LocalDate today = LocalDate.of(2026, 12, 17);

    @Test
    void formatsEscapesAndSendsBothMimeAlternatives() throws Exception {
        var main = invoice(today.minusDays(2));
        var fees = new SmsReminderRepository.EmailFees("Trung tâm <Ánh Dương>", "Nguyễn Thị An", List.of(
                new SmsReminderRepository.EmailInvoice("2026-11", "Lớp A & B", new BigDecimal("125000.25"), main.due()),
                new SmsReminderRepository.EmailInvoice("2026-12", "Lớp B", new BigDecimal("230000"), today.plusDays(5))));
        var content = EmailNhacHocPhi.render(main, fees, today);
        assertThat(content.subject()).contains("quá hạn");
        assertThat(content.plain()).contains("Nguyễn Thị An", "Trung tâm <Ánh Dương>", "11/2026", "12/2026",
                "15/12/2026", "22/12/2026", "125.000,25 VNĐ", "355.000,25 VNĐ", "Đã thanh toán: 0 VNĐ");
        assertThat(content.html()).contains("Trung tâm &lt;Ánh Dương&gt;", "Lớp A &amp; B", "max-width:600px",
                        "cid:edunest-brand-mark", "#EFF0FF")
                .doesNotContain("Trung tâm <Ánh Dương>", "<script");

        class Capture extends JavaMailSenderImpl {
            MimeMessage sent;

            @Override
            public void send(MimeMessage... messages) {
                assertThat(messages).hasSize(1);
                sent = messages[0];
            }
        }
        var sender = new Capture();
        var factory = new StaticListableBeanFactory();
        factory.addBean("sender", sender);
        var channel = new EmailKenhNhacNo(factory.getBeanProvider(JavaMailSender.class),
                new NhacNoProperties(new NhacNoProperties.Email("sender@example.invalid")), "smtp.example.invalid");
        channel.sendFallback("receiver@example.invalid", content);
        sender.sent.saveChanges();
        var body = (Multipart) sender.sent.getContent();
        var related = (Multipart) body.getBodyPart(0).getContent();
        assertThat(related.getContentType()).startsWith("multipart/related");
        assertThat(related.getBodyPart(1).getContentType()).startsWith("image/png");
        assertThat(related.getBodyPart(1).getHeader("Content-ID")).containsExactly("<edunest-brand-mark>");
        var alternative = (Multipart) related.getBodyPart(0).getContent();
        assertThat(alternative.getContentType()).startsWith("multipart/alternative");
        assertThat(alternative.getBodyPart(0).getContentType()).startsWith("text/plain");
        assertThat(alternative.getBodyPart(1).getContentType()).startsWith("text/html");
        assertThat(alternative.getBodyPart(1).getContent()).isEqualTo(content.html());
        assertThat(sender.sent.getAllRecipients()).singleElement().hasToString("receiver@example.invalid");
        String sample = System.getProperty("edunest.test.emailFixture");
        if (sample != null && !sample.isBlank()) {
            try (var output = Files.newOutputStream(Path.of(sample))) {
                sender.sent.writeTo(output);
            }
        }
    }

    @Test
    void labelsUpcomingAndDueTodayAndPreservesLegacyPeriodLabels() {
        for (int days : List.of(0, 3)) {
            var invoice = invoice(today.plusDays(days));
            var fees = new SmsReminderRepository.EmailFees("Trung tâm thử nghiệm", null, List.of(
                    new SmsReminderRepository.EmailInvoice("Kỳ hè", "Lớp A", invoice.amount(), invoice.due())));
            var email = EmailNhacHocPhi.render(invoice, fees, today);
            assertThat(email.subject()).contains(days == 0 ? "đến hạn hôm nay" : "sắp đến hạn");
            assertThat(email.plain()).contains("Kính gửi Quý phụ huynh,", "Kỳ hè");
        }
    }

    private SmsReminderRepository.Invoice invoice(LocalDate due) {
        return new SmsReminderRepository.Invoice(UUID.randomUUID(), "2026-11", new BigDecimal("125000.25"), due,
                null, "Nguyễn Văn Bình", "Lớp A & B");
    }

    @Test
    void rendersNetPaidAndBalanceAfterPartialPayment() {
        var invoice = invoice(today.plusDays(3));
        var fee = new SmsReminderRepository.EmailInvoice("2026-12", "Lớp A",
                new BigDecimal("200000"), invoice.due(), new BigDecimal("75000"), new BigDecimal("125000"));
        var email = EmailNhacHocPhi.render(invoice, new SmsReminderRepository.EmailFees("Trung tâm thử", null, List.of(fee)), today);
        assertThat(email.plain()).contains("Đã thanh toán: 75.000 VNĐ", "Còn phải đóng: 125.000 VNĐ");
        assertThat(email.html()).contains("Đã thanh toán: 75.000 VNĐ", "Tổng số tiền còn phải đóng: 125.000 VNĐ");
    }
}
