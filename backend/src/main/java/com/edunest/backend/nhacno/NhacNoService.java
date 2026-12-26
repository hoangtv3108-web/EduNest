package com.edunest.backend.nhacno;

import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.util.CheDuLieu;
import com.edunest.backend.util.ThoiGianVN;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

@Service
public class NhacNoService {
    private static final Logger log = LoggerFactory.getLogger(NhacNoService.class);
    private static final int BATCH = 25;
    private final SmsReminderRepository outbox;
    private final NhacNoRepository historical;
    private final SmsProvider sms;
    private final EmailKenhNhacNo email;
    private final SmsConfig config;
    private final NhatKyKiemToanService audit;
    private final TransactionTemplate tx;
    private final Clock clock;

    @Autowired
    NhacNoService(SmsReminderRepository outbox, NhacNoRepository historical, SmsProvider sms,
            EmailKenhNhacNo email, SmsConfig config, NhatKyKiemToanService audit, TransactionTemplate tx) {
        this(outbox, historical, sms, email, config, audit, tx, Clock.system(ThoiGianVN.MUI_GIO));
    }

    NhacNoService(SmsReminderRepository outbox, NhacNoRepository historical, SmsProvider sms,
            EmailKenhNhacNo email, SmsConfig config, NhatKyKiemToanService audit, TransactionTemplate tx, Clock clock) {
        this.outbox = outbox;
        this.historical = historical;
        this.sms = sms;
        this.email = email;
        this.config = config;
        this.audit = audit;
        this.tx = tx;
        this.clock = clock;
    }

    public record SettingsView(SmsSettings settings, boolean dispatchEnabled, boolean smsConfigured,
            boolean smtpConfigured, String provider, String approvedBrandname) {}
    public record ContactView(boolean smsConfirmed, boolean emailApproved, String maskedPhone, String maskedEmail) {}
    public record Preview(UUID invoiceId, String student, String period, LocalDate due,
            String channel, String recipient, String text, SmsText.Size size, BigDecimal estimatedVnd, boolean canSend, String fingerprint) {}
    public record Overview(List<Map<String, Object>> totals, int emailFallbackAttempts, Integer todaySegments, Integer monthSegments,
            BigDecimal reservedMonthVnd, BigDecimal monthlyBudgetVnd, boolean nearingLimit) {}
    private record Send(UUID event, UUID attempt, String channel, String address, String text,
            EmailNhacHocPhi emailContent, int tryNumber) {}

    public SettingsView settings() {
        SmsSettings rules = tx.execute(s -> outbox.settings(false).orElseGet(SmsSettings::defaults));
        return new SettingsView(rules, config.enabled(), sms.ready(), emailReady(), config.provider(),
                sms.ready() ? config.brandname() : null);
    }

    public SettingsView settings(SmsSettings rules) {
        rules.validatePolicy();
        tx.executeWithoutResult(txStatus -> {
            var before = outbox.settings(true).orElseGet(SmsSettings::defaults);
            outbox.saveSettings(rules);
            audit.ghi("CAU_HINH_NHAC_PHI", "THONG_BAO", tenant(), policySummary(before), policySummary(rules));
            if (!Objects.equals(before.upcoming(), rules.upcoming()) || !Objects.equals(before.due(), rules.due())
                    || !Objects.equals(before.overdue(), rules.overdue())) {
                audit.ghi("DOI_MAU_NHAC_PHI", "THONG_BAO", tenant(), null, Map.of("updated", true));
            }
        });
        return settings();
    }

    private static Map<String, Object> policySummary(SmsSettings s) {
        return Map.ofEntries(Map.entry("enabled", s.enabled()), Map.entry("emailFallback", s.emailFallback()),
                Map.entry("offsets", s.offsets()), Map.entry("starts", s.from().toString()),
                Map.entry("ends", s.until().toString()), Map.entry("dailySegments", s.dailySegments()),
                Map.entry("monthlySegments", s.monthlySegments()), Map.entry("perInvoice", s.perInvoice()),
                Map.entry("retries", s.retries()), Map.entry("unitPriceVnd", Objects.toString(s.unitPriceVnd(), "")),
                Map.entry("monthlyBudgetVnd", Objects.toString(s.monthlyBudgetVnd(), "")));
    }

    public ContactView contact(UUID id) {
        return tx.execute(state -> contactView(recipient(id)));
    }

    public ContactView consent(UUID id, boolean phoneConfirmed, boolean emailApproved) {
        return tx.execute(state -> {
            var contact = recipient(id);
            String phone = phoneConfirmed ? ReminderContact.mobile(contact.phone()) : null;
            String mail = emailApproved ? ReminderContact.email(contact.email()) : null;
            if ((phoneConfirmed && phone == null) || (emailApproved && mail == null)) {
                throw new IllegalArgumentException("Thông tin liên hệ đăng ký không hợp lệ");
            }
            outbox.consent(contact, phone, mail);
            audit.ghi("QUYEN_NHAN_NHAC_PHI", "PHU_HUYNH", id,
                    Map.of("sms", contact.sms() != null, "email", contact.fallback() != null),
                    Map.of("sms", phone != null, "email", mail != null));
            return contactView(recipient(id));
        });
    }

    private SmsReminderRepository.Recipient recipient(UUID id) {
        return outbox.recipient(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Không tìm thấy người liên hệ đã liên kết"));
    }

    private static ContactView contactView(SmsReminderRepository.Recipient c) {
        return new ContactView(c.sms() != null, c.fallback() != null,
                CheDuLieu.soDienThoai(ReminderContact.mobile(c.phone())), CheDuLieu.email(ReminderContact.email(c.email())));
    }

    public Preview preview(UUID id) {
        return tx.execute(s -> preview(eligibleInvoice(id, false), outbox.settings(false).orElseGet(SmsSettings::defaults)));
    }

    public boolean manual(UUID id, String fingerprint) {
        tenant();
        UUID event = tx.execute(s -> {
            SmsSettings rules = outbox.settings(true).orElseGet(SmsSettings::defaults);
            var invoice = eligibleInvoice(id, true);
            Preview latest = preview(invoice, rules);
            if (!latest.canSend() || !latest.fingerprint().equals(fingerprint)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Điều kiện gửi đã thay đổi. Hãy xem lại bản xem trước.");
            }
            var queued = outbox.enqueue(invoice, milestone(invoice), today(), rules.perInvoice(), fingerprint);
            queued.ifPresent(e -> audit.ghi("YEU_CAU_NHAC_PHI", "THONG_BAO", e, null,
                    Map.of("invoiceId", id, "milestone", milestone(invoice))));
            return queued.orElse(null);
        });
        return event != null;
    }

    private Preview preview(SmsReminderRepository.Invoice invoice, SmsSettings rules) {
        int offset = offset(invoice);
        String text = SmsText.render(rules.template(offset), config.displayBrand());
        var size = SmsText.size(text);
        boolean useSms = sms.ready() && invoice.recipient().sms() != null && size.segments() <= 3
                && withinBudget(rules, size.segments(), outbox.usage(rules.unitPriceVnd()));
        var emailContent = !useSms && rules.emailFallback() && emailReady() && invoice.recipient().fallback() != null
                ? emailContent(invoice).orElse(null) : null;
        boolean useEmail = emailContent != null;
        String contact = useSms ? invoice.recipient().sms() : useEmail ? invoice.recipient().fallback() : null;
        BigDecimal cost = useSms ? estimated(rules, size.segments()) : null;
        String message = useEmail ? emailContent.plain() : text;
        String fingerprint = fingerprint(invoice, useSms ? "SMS" : useEmail ? "EMAIL" : "", contact, message, cost);
        boolean canSendEmail = useEmail && !outbox.hasStudentEmailAttempt(invoice.id(), invoice.recipient().id(), today());
        return new Preview(invoice.id(), invoice.student(), invoice.period(), invoice.due(),
                useSms ? "SMS" : useEmail ? "EMAIL" : null,
                useSms ? CheDuLieu.soDienThoai(invoice.recipient().sms()) : useEmail ? CheDuLieu.email(invoice.recipient().fallback()) : null,
                message,
                useEmail ? null : size, cost, config.enabled() && rules.enabled()
                && rules.openAt(LocalTime.now(clock)) && rules.offsets().contains(offset) && (useSms || canSendEmail), fingerprint);
    }

    private Optional<EmailNhacHocPhi> emailContent(SmsReminderRepository.Invoice invoice) {
        return outbox.emailFees(invoice.id(), invoice.recipient().id())
                .map(fees -> EmailNhacHocPhi.render(invoice, fees, today()));
    }

    private static String fingerprint(SmsReminderRepository.Invoice invoice, String channel,
            String target, String text, BigDecimal cost) {
        String input = invoice.id() + "|" + invoice.recipient().id() + "|" + invoice.amount()
                + "|" + invoice.due() + "|" + invoice.period() + "|" + channel + "|" + target + "|" + text + "|" + cost;
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Không thể tạo dấu vết xác nhận", e);
        }
    }

    public KetQuaQuetNhacNo dryScan() {
        return tx.execute(s -> {
            var rules = outbox.settings(false).orElseGet(SmsSettings::defaults);
            int eligible = rules.offsets().stream().mapToInt(o ->
                    outbox.dueOn(today().minusDays(o), Integer.toString(o), rules.perInvoice()).size()).sum();
            return new KetQuaQuetNhacNo(eligible, 0, 0, 0, 0, 0);
        });
    }

    private SmsReminderRepository.Invoice eligibleInvoice(UUID id, boolean lock) {
        return outbox.invoice(id, lock).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Không tìm thấy hóa đơn còn phải thu"));
    }

    public KetQuaQuetNhacNo quetVaNhac(LocalDate day) {
        tenant();
        int queued = tx.execute(s -> {
            var rules = outbox.settings(true).orElseGet(SmsSettings::defaults);
            outbox.recoverInterrupted();
            if (!config.enabled() || !rules.enabled()) return 0;
            int created = 0;
            for (int offset : rules.offsets().stream().sorted().toList()) {
                String milestone = Integer.toString(offset);
                for (var invoice : outbox.dueOn(day.minusDays(offset), milestone, rules.perInvoice())) {
                    if (outbox.enqueue(invoice, milestone, day, rules.perInvoice(), null).isPresent()) created++;
                }
            }
            return created;
        });
        int processed = 0;
        int accepted = 0;
        if (config.enabled()) {
            for (int i = 0; i < BATCH; i++) {
                Send send = tx.execute(s -> claim());
                if (send == null) break;
                if (send.attempt() == null) continue;
                processed++;
                SmsProvider.Result result = transport(send);
                if (result.state() == SmsProvider.State.SENT || result.state() == SmsProvider.State.DELIVERED) accepted++;
                try {
                    tx.executeWithoutResult(s -> finish(send.event(), send.attempt(), send.channel(),
                            send.tryNumber(), result, false));
                } catch (RuntimeException e) {
                    // Reservation was committed. Recovery will park it as UNKNOWN without a duplicate send.
                    log.error("Không cập nhật được kết quả nhắc phí event={} class={}", send.event(), e.getClass().getSimpleName());
                }
            }
            poll();
        }
        return new KetQuaQuetNhacNo(queued, accepted, 0, 0, 0, processed);
    }

    private Send claim() {
        SmsSettings rules = outbox.settings(true).orElseGet(SmsSettings::defaults);
        if (!rules.enabled() || !rules.openAt(LocalTime.now(clock))) return null;
        var event = outbox.claimNext().orElse(null);
        if (event == null) return null;
        var invoice = outbox.invoice(event.invoiceId(), true).orElse(null);
        if (invoice == null || !event.day().equals(today()) || !invoice.due().equals(event.due())
                || invoice.amount().compareTo(event.amount()) != 0 || !invoice.period().strip().equalsIgnoreCase(event.period())
                || !Objects.equals(event.parentId(), invoice.recipient().id())
                || !rules.offsets().contains(offset(invoice))
                || ("PENDING".equals(event.state()) && event.previewHash() != null
                    && !event.previewHash().equals(preview(invoice, rules).fingerprint()))) {
            outbox.eventState(event.id(), "CANCELLED", 0);
            audit.ghi("HUY_NHAC_PHI", "THONG_BAO", event.id(), null, Map.of("reason", "INVOICE_OR_SCHEDULE_CHANGED"));
            return new Send(event.id(), null, null, null, null, null, 0);
        }
        String number = invoice.recipient().sms();
        String text = SmsText.render(rules.template(offset(invoice)), config.displayBrand());
        int segments = SmsText.size(text).segments();
        if (!"FALLBACK_PENDING".equals(event.state()) && sms.ready() && number != null && segments <= 3
                && outbox.attempts(event.id(), "SMS") <= rules.retries()
                && withinBudget(rules, segments, outbox.usage(rules.unitPriceVnd()))) {
            return reserve(event.id(), "SMS", number, text, null, segments, estimated(rules, segments));
        }
        String mail = invoice.recipient().fallback();
        String reason = "NO_ELIGIBLE_CHANNEL";
        if (rules.emailFallback() && emailReady() && mail != null && outbox.attempts(event.id(), "EMAIL") == 0) {
            if (outbox.hasStudentEmailAttempt(invoice.id(), invoice.recipient().id(), today())) {
                outbox.eventState(event.id(), "CANCELLED", 0);
                audit.ghi("HUY_NHAC_PHI", "THONG_BAO", event.id(), null, Map.of("reason", "STUDENT_EMAIL_ALREADY_RESERVED"));
                return new Send(event.id(), null, null, null, null, null, 0);
            }
            var content = emailContent(invoice).orElse(null);
            if (content != null && outbox.reserveEmailQuota(today())) {
                audit.ghi("DU_PHONG_EMAIL", "THONG_BAO", event.id(), null, Map.of("channel", "EMAIL"));
                return reserve(event.id(), "EMAIL", mail, null, content, 0, null);
            }
            reason = content == null ? "NO_EMAIL_INVOICES" : "EMAIL_DAILY_LIMIT";
        }
        outbox.eventState(event.id(), "FAILED", 0);
        audit.ghi("NHAC_PHI_KHONG_GUI", "THONG_BAO", event.id(), null, Map.of("reason", reason));
        return new Send(event.id(), null, null, null, null, null, 0);
    }

    private Send reserve(UUID event, String channel, String address, String text,
            EmailNhacHocPhi content, int segments, BigDecimal cost) {
        int attemptNo = outbox.attempts(event, channel) + 1;
        String masked = "SMS".equals(channel) ? CheDuLieu.soDienThoai(address) : CheDuLieu.email(address);
        UUID attempt = outbox.reserve(event, channel, masked, segments, cost);
        outbox.eventState(event, "PROCESSING", 0);
        if (attemptNo > 1) audit.ghi("THU_LAI_NHAC_PHI", "THONG_BAO", event, null, Map.of("attempt", attemptNo));
        return new Send(event, attempt, channel, address, text, content, attemptNo);
    }

    private SmsProvider.Result transport(Send send) {
        try {
            if ("SMS".equals(send.channel())) return sms.submit(send.address(), send.text());
            email.sendFallback(send.address(), send.emailContent());
            return SmsProvider.Result.of(SmsProvider.State.SUBMITTED, "SMTP_ACCEPTED");
        } catch (RuntimeException e) {
            return SmsProvider.Result.of(SmsProvider.State.UNKNOWN, "TRANSPORT_UNCERTAIN");
        }
    }

    private void finish(UUID event, UUID attempt, String channel, int tryNumber, SmsProvider.Result r, boolean poll) {
        var rules = outbox.settings(true).orElseGet(SmsSettings::defaults);
        if (outbox.finish(attempt, r, poll) == 0) return;
        String next = r.state().name();
        int delay = 0;
        if (r.state() == SmsProvider.State.RETRY_PENDING && tryNumber <= rules.retries()) {
            delay = 60 * (1 << Math.min(tryNumber - 1, 5));
        } else if ("SMS".equals(channel)
                && (r.state() == SmsProvider.State.FAILED || r.state() == SmsProvider.State.RETRY_PENDING)) {
            next = rules.emailFallback() ? "FALLBACK_PENDING" : "FAILED";
        }
        outbox.eventState(event, next, delay);
        audit.ghi("KET_QUA_NHAC_PHI", "THONG_BAO", event, null, Map.of("channel", channel, "state", next));
    }

    private void poll() {
        if (!sms.ready()) return;
        for (int n = 0; n < 10; n++) {
            var check = tx.execute(s -> outbox.nextPoll().orElse(null));
            if (check == null) break;
            var result = sms.status(check.messageId());
            // Transient lookup failure doesn't erase the last confirmed provider status.
            if (result.state() == SmsProvider.State.UNKNOWN) continue;
            tx.executeWithoutResult(s -> finish(check.eventId(), check.attemptId(), "SMS", 0, result, true));
        }
    }

    boolean emailReady() {
        return config.enabled() && config.emailFallbackEnabled() && email.ready();
    }

    static BigDecimal estimated(SmsSettings rules, int segments) {
        return rules.unitPriceVnd() == null ? null : rules.unitPriceVnd().multiply(BigDecimal.valueOf(segments));
    }

    static boolean withinBudget(SmsSettings rules, int segments, SmsReminderRepository.Usage usage) {
        if (usage.daily() + segments > rules.dailySegments() || usage.monthly() + segments > rules.monthlySegments()) return false;
        return rules.monthlyBudgetVnd() == null ||
                usage.monthlyVnd().add(estimated(rules, segments)).compareTo(rules.monthlyBudgetVnd()) <= 0;
    }

    public Overview overview() {
        return tx.execute(s -> {
            var rules = outbox.settings(false).orElseGet(SmsSettings::defaults);
            var usage = outbox.usage(rules.unitPriceVnd());
            boolean near = usage.daily() * 5L >= rules.dailySegments() * 4L
                    || usage.monthly() * 5L >= rules.monthlySegments() * 4L
                    || (rules.monthlyBudgetVnd() != null && usage.monthlyVnd()
                        .compareTo(rules.monthlyBudgetVnd().multiply(new BigDecimal("0.8"))) >= 0);
            return new Overview(outbox.totals(), outbox.fallbackAttempts(), usage.daily(), usage.monthly(),
                    rules.unitPriceVnd() == null && usage.monthlyVnd().signum() == 0 ? null : usage.monthlyVnd(),
                    rules.monthlyBudgetVnd(), near);
        });
    }

    public List<Map<String, Object>> history() {
        return tx.execute(s -> outbox.history());
    }

    public List<LichSuNhacNoResponse> layLichSu(int limit) {
        return tx.execute(s -> historical.layLichSu(Math.max(1, Math.min(limit, 200))));
    }

    public boolean cancel(UUID id) {
        return Boolean.TRUE.equals(tx.execute(s -> {
            if (!outbox.cancel(id)) return false;
            audit.ghi("HUY_NHAC_PHI", "THONG_BAO", id, null, Map.of("reason", "MANUAL"));
            return true;
        }));
    }

    private int offset(SmsReminderRepository.Invoice i) {
        return Math.toIntExact(ChronoUnit.DAYS.between(i.due(), today()));
    }

    private String milestone(SmsReminderRepository.Invoice i) {
        return Integer.toString(offset(i));
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    private static UUID tenant() {
        UUID id = TenantContext.get();
        if (id == null) throw new IllegalStateException("Không xác định được tenant_id");
        return id;
    }
}
