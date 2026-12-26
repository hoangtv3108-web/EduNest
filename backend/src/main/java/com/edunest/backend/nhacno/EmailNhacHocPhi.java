package com.edunest.backend.nhacno;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Locale;
import org.springframework.web.util.HtmlUtils;

record EmailNhacHocPhi(String subject, String plain, String html) {
    static final String LOGO_CID = "edunest-brand-mark";
    private static final Locale VI = Locale.forLanguageTag("vi-VN");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/uuuu", VI);
    private static final DateTimeFormatter PERIOD = DateTimeFormatter.ofPattern("MM/uuuu", VI);

    static EmailNhacHocPhi render(SmsReminderRepository.Invoice invoice, SmsReminderRepository.EmailFees fees,
            LocalDate today) {
        String status = status(invoice.due(), today);
        String heading = "Học phí " + status;
        String greeting = fees.guardian() == null || fees.guardian().isBlank()
                ? "Kính gửi Quý phụ huynh," : "Kính gửi Quý phụ huynh " + fees.guardian() + ",";
        String intro = fees.center() + " xin nhắc về học phí kỳ " + period(invoice.period())
                + " của học viên " + invoice.student() + " (" + invoice.classroom() + ").";
        BigDecimal total = fees.invoices().stream().map(SmsReminderRepository.EmailInvoice::balance)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        String summary = "Tổng số tiền còn phải đóng: " + money(total);
        String footer = "Nếu Quý phụ huynh đã chuyển khoản hoặc cần đối chiếu, vui lòng liên hệ "
                + fees.center() + ".";
        StringBuilder plain = new StringBuilder().append(heading).append("\n\n").append(greeting)
                .append("\n").append(intro).append("\n\n").append("Chi tiết các kỳ chưa thanh toán\n");
        StringBuilder rows = new StringBuilder();
        for (var item : fees.invoices()) {
            String label = period(item.period());
            String due = item.due().format(DATE);
            String amount = money(item.amount());
            String state = status(item.due(), today);
            String paid = money(item.paid());
            String balance = money(item.balance());
            plain.append("\nKỳ ").append(label).append(" | ").append(item.classroom())
                    .append("\nHạn đóng: ").append(due).append(" (").append(state).append(")")
                    .append("\nHọc phí: ").append(amount).append(" | Đã thanh toán: ").append(paid)
                    .append(" | Còn phải đóng: ").append(balance).append("\n");
            rows.append("""
                    <tr>
                      <td style="padding:12px 8px;border-bottom:1px solid #CBD2DE;vertical-align:top;overflow-wrap:anywhere;">
                        <strong>%s</strong><br>%s<br><span style="color:%s;">Hạn %s · %s</span>
                      </td>
                      <td style="padding:12px 8px;border-bottom:1px solid #CBD2DE;vertical-align:top;overflow-wrap:anywhere;">
                        Học phí: %s<br>Đã thanh toán: %s<br><strong>Còn phải đóng: %s</strong>
                      </td>
                    </tr>
                    """.formatted(html(label), html(item.classroom()), item.due().isBefore(today) ? "#9a3412" : "#475569",
                            html(due), html(state), html(amount), html(paid), html(balance)));
        }
        plain.append("\n").append(summary).append("\n\n").append(footer).append("\nEduNest");
        String body = """
                <!doctype html>
                <html lang="vi">
                <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
                <body style="margin:0;background:#F6F5F0;color:#14243D;font:15px/1.55 Arial,sans-serif;">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="background:#F6F5F0;">
                    <tr><td align="center" style="padding:18px 8px;">
                      <table role="presentation" width="100%%" cellspacing="0" cellpadding="0"
                             style="width:100%%;max-width:600px;background:#ffffff;text-align:left;">
                        <tr><td style="padding:14px 18px;background:#EFF0FF;border-bottom:1px solid #CBD2DE;color:#14243D;">
                          <table role="presentation" cellspacing="0" cellpadding="0"><tr>
                            <td style="padding-right:10px;"><img src="cid:%s" width="36" height="36" alt="" style="display:block;border:0;"></td>
                            <td><strong>EduNest</strong><br>%s</td>
                          </tr></table>
                        </td></tr>
                        <tr><td style="padding:18px;">
                          <h1 style="margin:0 0 14px;font-size:22px;line-height:1.25;color:%s;">%s</h1>
                          <p style="margin:0 0 10px;">%s</p>
                          <p style="margin:0 0 16px;">%s</p>
                          <h2 style="margin:0 0 6px;font-size:16px;">Chi tiết các kỳ chưa thanh toán</h2>
                          <table width="100%%" cellspacing="0" cellpadding="0"
                                 style="width:100%%;table-layout:fixed;font-size:14px;line-height:1.45;text-align:left;">
                            <thead><tr style="background:#F6F5F0;">
                              <th scope="col" width="44%%" style="padding:8px;">Kỳ, lớp và hạn đóng</th>
                              <th scope="col" style="padding:8px;">Số tiền (VNĐ)</th>
                            </tr></thead>
                            <tbody>%s</tbody>
                          </table>
                          <p style="padding:10px;background:#EFF0FF;color:#14243D;"><strong>%s</strong></p>
                          <p style="margin:12px 0 0;color:#475569;">%s</p>
                        </td></tr>
                      </table>
                    </td></tr>
                  </table>
                </body>
                </html>
                """.formatted(LOGO_CID, html(fees.center()), invoice.due().isBefore(today) ? "#9a3412" : "#1E3FA8",
                        html(heading), html(greeting), html(intro), rows, html(summary), html(footer));
        return new EmailNhacHocPhi("[EduNest] " + heading, plain.toString(), body);
    }

    private static String status(LocalDate due, LocalDate today) {
        if (due.isBefore(today)) return "quá hạn";
        if (due.isEqual(today)) return "đến hạn hôm nay";
        return "sắp đến hạn";
    }

    private static String period(String value) {
        try {
            return YearMonth.parse(value.strip()).format(PERIOD);
        } catch (DateTimeParseException e) {
            return value;
        }
    }

    private static String money(BigDecimal amount) {
        NumberFormat format = NumberFormat.getNumberInstance(VI);
        format.setMaximumFractionDigits(2);
        return format.format(amount) + " VNĐ";
    }

    private static String html(String value) {
        return HtmlUtils.htmlEscape(value, "UTF-8");
    }
}
