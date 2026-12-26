package com.edunest.backend.nhacno;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;

@Repository
class SmsReminderRepository {
    private final JdbcClient jdbc;
    private final int emailTenantLimit;
    private final int emailGlobalLimit;

    SmsReminderRepository(JdbcClient jdbc,
            @Value("${edunest.notification.email-daily-tenant-limit:10}") int emailTenantLimit,
            @Value("${edunest.notification.email-daily-global-limit:100}") int emailGlobalLimit) {
        if (emailTenantLimit < 0 || emailGlobalLimit < 0 || emailTenantLimit > emailGlobalLimit) {
            throw new IllegalArgumentException("Email daily limits must satisfy 0 <= tenant <= global");
        }
        this.jdbc = jdbc;
        this.emailTenantLimit = emailTenantLimit;
        this.emailGlobalLimit = emailGlobalLimit;
    }

    boolean reserveEmailQuota(LocalDate day) {
        return reserveEmailQuota(day, emailTenantLimit, emailGlobalLimit);
    }

    // The caller holds that tenant's settings row lock until the attempt is committed.
    boolean reserveEmailQuota(LocalDate day, int tenantLimit, int globalLimit) {
        if (tenantLimit == 0) return false;
        return jdbc.sql("""
                INSERT INTO email_fallback_daily_quota(local_day, reserved)
                SELECT :day, 1
                WHERE (SELECT count(*) FROM sms_reminder_attempt WHERE channel = 'EMAIL'
                    AND started_at >= (CAST(:day AS date)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
                    AND started_at < ((CAST(:day AS date) + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')) < :tenantLimit
                ON CONFLICT (local_day) DO UPDATE SET reserved = email_fallback_daily_quota.reserved + 1
                WHERE email_fallback_daily_quota.reserved < :globalLimit
                RETURNING reserved
                """).param("day", day).param("tenantLimit", tenantLimit).param("globalLimit", globalLimit)
                .query(Integer.class).optional().isPresent();
    }

    record Recipient(UUID id, String phone, String email, String approvedPhone, String approvedEmail) {
        String sms() {
            String normalized = ReminderContact.mobile(phone);
            return normalized != null && normalized.equals(approvedPhone) ? normalized : null;
        }

        String fallback() {
            String normalized = ReminderContact.email(email);
            return normalized != null && normalized.equals(approvedEmail) ? normalized : null;
        }
    }

    record Invoice(UUID id, String period, BigDecimal amount, LocalDate due, Recipient recipient,
            String student, String classroom) {}
    record EmailInvoice(String period, String classroom, BigDecimal amount, LocalDate due,
                        BigDecimal paid, BigDecimal balance) {
        EmailInvoice(String period, String classroom, BigDecimal amount, LocalDate due) {
            this(period, classroom, amount, due, BigDecimal.ZERO, amount);
        }
    }
    record EmailFees(String center, String guardian, List<EmailInvoice> invoices) {}
    record Event(UUID id, UUID invoiceId, UUID parentId, String period, BigDecimal amount, LocalDate due,
            LocalDate day, String milestone, String state, String previewHash) {}
    record Poll(UUID attemptId, UUID eventId, String messageId) {}
    record Usage(int daily, int monthly, BigDecimal monthlyVnd) {}

    private static final String INVOICES = """
            SELECT hd.id, hd.ky_hoc_phi, hd.con_no AS so_tien, hd.han_dong, ph.id AS parent_id, ph.sdt_zalo,
                   ph.email, c.phone_e164, c.approved_email, hv.ho_ten AS student, l.ten_lop AS classroom
            FROM hoa_don_so_du hd
            JOIN ghi_danh gd ON (gd.tenant_id, gd.id)=(hd.tenant_id, hd.ghi_danh_id)
            JOIN hoc_vien hv ON (hv.tenant_id, hv.id)=(gd.tenant_id, gd.hoc_vien_id)
            JOIN lop l ON (l.tenant_id, l.id)=(gd.tenant_id, gd.lop_id)
            LEFT JOIN phu_huynh ph ON (ph.tenant_id, ph.id)=(hv.tenant_id, hv.phu_huynh_id)
            LEFT JOIN sms_reminder_contact c ON (c.tenant_id,c.parent_id)=(ph.tenant_id,ph.id)
            WHERE hd.trang_thai IN ('CHUA_THANH_TOAN','DA_THANH_TOAN') AND hd.con_no>0
            """;

    Optional<SmsSettings> settings(boolean lock) {
        return jdbc.sql("SELECT * FROM sms_reminder_settings WHERE tenant_id=app_tenant_id()"
                        + (lock ? " FOR UPDATE" : ""))
                .query((rs, pos) -> new SmsSettings(rs.getBoolean("enabled"), rs.getBoolean("email_fallback"),
                        Arrays.asList((Integer[]) rs.getArray("day_offsets").getArray()),
                        rs.getObject("starts_at", LocalTime.class), rs.getObject("ends_at", LocalTime.class),
                        rs.getInt("daily_segments"), rs.getInt("monthly_segments"), rs.getInt("max_per_invoice"),
                        rs.getInt("max_retries"), rs.getBigDecimal("unit_price_vnd"), rs.getBigDecimal("monthly_budget_vnd"),
                        rs.getString("upcoming_template"), rs.getString("due_template"), rs.getString("overdue_template")))
                .optional();
    }

    void saveSettings(SmsSettings s) {
        jdbc.sql("""
                INSERT INTO sms_reminder_settings VALUES (app_tenant_id(),:enabled,:fallback,
                    string_to_array(:days, ',')::integer[],:starts,:ends,:daily,:monthly,:invoice,:retries,
                    :price,:budget,:upcoming,:due,:overdue)
                ON CONFLICT (tenant_id) DO UPDATE SET
                   enabled=excluded.enabled,email_fallback=excluded.email_fallback,day_offsets=excluded.day_offsets,
                   starts_at=excluded.starts_at,ends_at=excluded.ends_at,daily_segments=excluded.daily_segments,
                   monthly_segments=excluded.monthly_segments,max_per_invoice=excluded.max_per_invoice,
                   max_retries=excluded.max_retries,unit_price_vnd=excluded.unit_price_vnd,
                   monthly_budget_vnd=excluded.monthly_budget_vnd,upcoming_template=excluded.upcoming_template,
                   due_template=excluded.due_template,overdue_template=excluded.overdue_template
                """)
                .param("enabled", s.enabled()).param("fallback", s.emailFallback())
                .param("days", s.offsets().stream().map(String::valueOf).collect(Collectors.joining(",")))
                .param("starts", s.from()).param("ends", s.until()).param("daily", s.dailySegments())
                .param("monthly", s.monthlySegments()).param("invoice", s.perInvoice()).param("retries", s.retries())
                .param("price", s.unitPriceVnd()).param("budget", s.monthlyBudgetVnd())
                .param("upcoming", s.upcoming()).param("due", s.due()).param("overdue", s.overdue()).update();
    }

    Optional<Recipient> recipient(UUID parent) {
        return jdbc.sql("""
                SELECT ph.id AS parent_id, ph.sdt_zalo, ph.email, c.phone_e164, c.approved_email
                FROM phu_huynh ph LEFT JOIN sms_reminder_contact c ON (c.tenant_id,c.parent_id)=(ph.tenant_id,ph.id)
                WHERE ph.id=:id AND EXISTS (SELECT 1 FROM hoc_vien h WHERE h.phu_huynh_id=ph.id AND h.tenant_id=ph.tenant_id)
                """).param("id", parent).query((rs, row) -> recipient(rs)).optional();
    }

    void consent(Recipient recipient, String phone, String email) {
        jdbc.sql("""
                INSERT INTO sms_reminder_contact(tenant_id,parent_id,phone_e164,approved_email)
                VALUES(app_tenant_id(),:id,:phone,:email)
                ON CONFLICT (tenant_id,parent_id) DO UPDATE SET phone_e164=excluded.phone_e164,
                    approved_email=excluded.approved_email, updated_at=now()
                """).param("id", recipient.id()).param("phone", phone).param("email", email).update();
    }

    List<Invoice> dueOn(LocalDate due, String milestone, int limit) {
        return jdbc.sql(INVOICES + """
                 AND hd.han_dong=:due AND NOT EXISTS (
                    SELECT 1 FROM sms_reminder_event e
                    WHERE e.invoice_id=hd.id AND e.period=lower(btrim(hd.ky_hoc_phi)) AND e.milestone=:milestone)
                 AND (SELECT count(*) FROM sms_reminder_event e WHERE e.invoice_id=hd.id) < :limit
                 AND (:milestone NOT LIKE '-%' OR NOT EXISTS (
                    SELECT 1 FROM lich_su_nhac_no ls WHERE ls.hoa_don_id=hd.id AND ls.trang_thai IN ('DA_GUI','DANG_GUI')))
                 ORDER BY hd.id LIMIT 100
                """).param("due", due).param("milestone", milestone).param("limit", limit).query(this::invoice).list();
    }

    Optional<Invoice> invoice(UUID id, boolean lock) {
        if (lock && jdbc.sql("SELECT id FROM hoa_don_hoc_phi WHERE id=:id FOR UPDATE")
                .param("id",id).query(UUID.class).optional().isEmpty()) return Optional.empty();
        return jdbc.sql(INVOICES + " AND hd.id=:id")
                .param("id", id).query(this::invoice).optional();
    }

    Optional<EmailFees> emailFees(UUID invoice, UUID parent) {
        record FeeRow(String center, String guardian, EmailInvoice item) {}
        var rows = jdbc.sql("""
                SELECT t.ten_trung_tam, p.ho_ten AS guardian,
                       hd.ky_hoc_phi, l.ten_lop, hd.phai_thu, hd.han_dong, hd.da_dong, hd.con_no
                FROM hoa_don_hoc_phi source
                JOIN ghi_danh origin ON (origin.tenant_id,origin.id)=(source.tenant_id,source.ghi_danh_id)
                JOIN hoc_vien h ON (h.tenant_id,h.id)=(origin.tenant_id,origin.hoc_vien_id)
                JOIN phu_huynh p ON (p.tenant_id,p.id)=(h.tenant_id,h.phu_huynh_id)
                JOIN tenant t ON t.id=h.tenant_id
                JOIN ghi_danh g ON (g.tenant_id,g.hoc_vien_id)=(h.tenant_id,h.id)
                JOIN lop l ON (l.tenant_id,l.id)=(g.tenant_id,g.lop_id)
                JOIN hoa_don_so_du hd ON (hd.tenant_id,hd.ghi_danh_id)=(g.tenant_id,g.id)
                WHERE source.tenant_id=app_tenant_id() AND source.id=:invoice AND p.id=:parent
                  AND hd.trang_thai IN ('CHUA_THANH_TOAN','DA_THANH_TOAN') AND hd.con_no>0
                ORDER BY hd.han_dong,hd.ky_hoc_phi,hd.id
                """).param("invoice", invoice).param("parent", parent)
                .query((rs, row) -> new FeeRow(rs.getString(1), rs.getString(2),
                        new EmailInvoice(rs.getString(3), rs.getString(4), rs.getBigDecimal(5),
                                rs.getObject(6, LocalDate.class),rs.getBigDecimal(7),rs.getBigDecimal(8)))).list();
        if (rows.isEmpty()) return Optional.empty();
        return Optional.of(new EmailFees(rows.getFirst().center(), rows.getFirst().guardian(),
                rows.stream().map(FeeRow::item).toList()));
    }

    boolean hasStudentEmailAttempt(UUID invoice, UUID parent, LocalDate day) {
        // The tenant settings lock held by the caller serializes this check and reservation.
        return jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1 FROM hoa_don_hoc_phi source
                    JOIN ghi_danh origin ON (origin.tenant_id,origin.id)=(source.tenant_id,source.ghi_danh_id)
                    JOIN ghi_danh g ON (g.tenant_id,g.hoc_vien_id)=(origin.tenant_id,origin.hoc_vien_id)
                    JOIN hoa_don_hoc_phi hd ON (hd.tenant_id,hd.ghi_danh_id)=(g.tenant_id,g.id)
                    JOIN sms_reminder_event e ON (e.tenant_id,e.invoice_id)=(hd.tenant_id,hd.id)
                    JOIN sms_reminder_attempt a ON (a.tenant_id,a.event_id)=(e.tenant_id,e.id)
                    WHERE source.tenant_id=app_tenant_id() AND source.id=:invoice AND e.parent_id=:parent
                      AND e.reminder_day=:day AND a.channel='EMAIL')
                """).param("invoice", invoice).param("parent", parent).param("day", day)
                .query(Boolean.class).single();
    }

    private Invoice invoice(ResultSet rs, int ignored) throws SQLException {
        return new Invoice(rs.getObject("id", UUID.class), rs.getString("ky_hoc_phi"),
                rs.getBigDecimal("so_tien"), rs.getObject("han_dong", LocalDate.class), recipient(rs),
                rs.getString("student"), rs.getString("classroom"));
    }

    private static Recipient recipient(ResultSet rs) throws SQLException {
        return new Recipient(rs.getObject("parent_id", UUID.class), rs.getString("sdt_zalo"), rs.getString("email"),
                rs.getString("phone_e164"), rs.getString("approved_email"));
    }

    Optional<UUID> enqueue(Invoice i, String milestone, LocalDate today, int limit, String fingerprint) {
        return jdbc.sql("""
                INSERT INTO sms_reminder_event(tenant_id,invoice_id,parent_id,period,milestone,due_on,amount_due,reminder_day,preview_hash,state)
                SELECT app_tenant_id(),:id,CAST(:parent AS uuid),lower(btrim(:period)),:milestone,:due,:amount,:day,:fingerprint,'PENDING'
                WHERE (SELECT count(*) FROM sms_reminder_event WHERE invoice_id=:id) < :limit
                AND (:milestone NOT LIKE '-%' OR NOT EXISTS (
                    SELECT 1 FROM lich_su_nhac_no WHERE hoa_don_id=:id AND trang_thai IN ('DA_GUI','DANG_GUI')))
                ON CONFLICT DO NOTHING RETURNING id
                """).param("id", i.id()).param("parent", i.recipient().id()).param("period", i.period())
                .param("milestone", milestone).param("due", i.due()).param("amount", i.amount())
                .param("day", today).param("limit", limit).param("fingerprint", fingerprint).query(UUID.class).optional();
    }

    Optional<Event> claimNext() {
        return jdbc.sql("""
                SELECT id, invoice_id, parent_id, period, amount_due, due_on, reminder_day, milestone, state, preview_hash
                FROM sms_reminder_event WHERE state IN ('PENDING','RETRY_PENDING','FALLBACK_PENDING') AND next_at<=now()
                ORDER BY next_at,id LIMIT 1 FOR UPDATE SKIP LOCKED
                """).query((rs, row) -> new Event(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
                        rs.getObject(3, UUID.class), rs.getString(4), rs.getBigDecimal(5), rs.getObject(6, LocalDate.class),
                        rs.getObject(7, LocalDate.class), rs.getString(8), rs.getString(9), rs.getString(10))).optional();
    }

    int attempts(UUID event, String channel) {
        return jdbc.sql("SELECT count(*) FROM sms_reminder_attempt WHERE event_id=:id AND channel=:channel")
                .param("id", event).param("channel", channel).query(Integer.class).single();
    }

    Usage usage(BigDecimal unitPrice) {
        return jdbc.sql("""
                WITH x AS (
                  SELECT *, greatest(estimated_segments,coalesce(actual_segments,0)) AS segments,
                      (started_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS local_day
                  FROM sms_reminder_attempt WHERE channel='SMS')
                SELECT coalesce(sum(segments) FILTER(WHERE local_day=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date),0),
                       coalesce(sum(segments),0),
                       coalesce(sum(greatest(coalesce(estimated_vnd,0),coalesce(:price,0)*segments,
                           CASE WHEN actual_currency='VND' THEN coalesce(actual_price,0) ELSE 0 END)),0)
                FROM x WHERE local_day >= date_trunc('month',now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                """).param("price", unitPrice, java.sql.Types.NUMERIC)
                .query((rs, row) -> new Usage(rs.getInt(1), rs.getInt(2), rs.getBigDecimal(3))).single();
    }

    UUID reserve(UUID event, String channel, String masked, int segments, BigDecimal vnd) {
        return jdbc.sql("""
                INSERT INTO sms_reminder_attempt(tenant_id,event_id,channel,state,seen_recipient,estimated_segments,estimated_vnd)
                VALUES(app_tenant_id(),:event,:channel,'PROCESSING',:seen,:segments,:vnd) RETURNING id
                """).param("event", event).param("channel", channel).param("seen", masked)
                .param("segments", segments).param("vnd", vnd).query(UUID.class).single();
    }

    void eventState(UUID id, String state, int delaySeconds) {
        jdbc.sql("""
                UPDATE sms_reminder_event SET state=:state,updated_at=now(),
                    next_at=now()+:delay*interval '1 second' WHERE id=:id
                """).param("id", id).param("state", state).param("delay", delaySeconds).update();
    }

    boolean cancel(UUID id) {
        return jdbc.sql("""
                UPDATE sms_reminder_event SET state='CANCELLED',updated_at=now()
                WHERE id=:id AND state IN ('PENDING','RETRY_PENDING','FALLBACK_PENDING')
                """).param("id", id).update() == 1;
    }

    int finish(UUID attempt, SmsProvider.Result r, boolean poll) {
        return jdbc.sql("""
                UPDATE sms_reminder_attempt SET state=:state,provider_id=coalesce(:provider,provider_id),
                  provider_code=coalesce(:code,provider_code),actual_segments=coalesce(:segments,actual_segments),
                  actual_price=coalesce(:price,actual_price),actual_currency=coalesce(:currency,actual_currency),
                  next_check=CASE WHEN :provider IS NOT NULL AND :state IN ('SUBMITTED','SENT','UNKNOWN')
                     THEN now()+interval '15 minutes' ELSE NULL END
                WHERE id=:id AND (
                   (NOT :is_poll AND state='PROCESSING') OR state='UNKNOWN'
                   OR (:is_poll AND (state='SUBMITTED' OR (state='SENT' AND :state<>'SUBMITTED'))))
                """).param("id", attempt).param("state", r.state().name()).param("provider", r.messageId(), java.sql.Types.VARCHAR)
                .param("code", r.code()).param("segments", r.segments(), java.sql.Types.INTEGER)
                .param("price", r.price(), java.sql.Types.NUMERIC).param("currency", r.currency(), java.sql.Types.CHAR)
                .param("is_poll", poll).update();
    }

    Optional<Poll> nextPoll() {
        return jdbc.sql("""
                WITH ready AS (
                   SELECT id FROM sms_reminder_attempt WHERE provider_id IS NOT NULL AND next_check<=now()
                      AND started_at>=now()-interval '48 hours'
                   ORDER BY next_check,id LIMIT 1 FOR UPDATE SKIP LOCKED)
                UPDATE sms_reminder_attempt a SET next_check=now()+interval '5 minutes'
                FROM ready WHERE a.id=ready.id RETURNING a.id,a.event_id,a.provider_id
                """).query((rs, row) -> new Poll(rs.getObject(1,UUID.class), rs.getObject(2,UUID.class),
                        rs.getString(3))).optional();
    }

    void recoverInterrupted() {
        jdbc.sql("""
                WITH timed AS (
                    UPDATE sms_reminder_attempt SET state='UNKNOWN',provider_code='INTERRUPTED'
                    WHERE state='PROCESSING' AND started_at<now()-interval '2 minutes' RETURNING event_id)
                UPDATE sms_reminder_event SET state='UNKNOWN',updated_at=now()
                WHERE state='PROCESSING' AND id IN (SELECT event_id FROM timed)
                """).update();
    }

    List<Map<String, Object>> history() {
        return jdbc.sql("""
                SELECT e.id, e.invoice_id AS "hoaDonId", e.period AS "kyHocPhi", e.milestone,
                       e.state AS "trangThai", e.reminder_day AS "ngayNhac", e.updated_at AS "ngayTao",
                       hv.ho_ten AS "tenHocVien", l.ten_lop AS "tenLop", a.channel AS "kenhGui",
                       a.seen_recipient AS "nguoiNhan", a.provider_code AS "chiTietLoi",
                       a.estimated_segments AS "estimatedSegments",a.actual_segments AS "actualSegments",
                       a.estimated_vnd AS "estimatedVnd",a.actual_price AS "actualPrice",
                       a.actual_currency AS "actualCurrency",
                       (SELECT count(*) FROM sms_reminder_attempt t WHERE t.event_id=e.id) AS attempts
                FROM sms_reminder_event e
                JOIN hoa_don_hoc_phi hd ON (hd.tenant_id,hd.id)=(e.tenant_id,e.invoice_id)
                JOIN ghi_danh gd ON (gd.tenant_id,gd.id)=(hd.tenant_id,hd.ghi_danh_id)
                JOIN hoc_vien hv ON (hv.tenant_id,hv.id)=(gd.tenant_id,gd.hoc_vien_id)
                JOIN lop l ON (l.tenant_id,l.id)=(gd.tenant_id,gd.lop_id)
                LEFT JOIN LATERAL (SELECT * FROM sms_reminder_attempt WHERE event_id=e.id
                    ORDER BY started_at DESC, id DESC LIMIT 1) a ON true
                ORDER BY e.updated_at DESC,e.id LIMIT 200
                """).query().listOfRows();
    }

    int fallbackAttempts() {
        return jdbc.sql("SELECT count(*) FROM sms_reminder_attempt WHERE channel='EMAIL'")
                .query(Integer.class).single();
    }

    List<Map<String, Object>> totals() {
        return jdbc.sql("""
                SELECT state, count(*) AS count FROM sms_reminder_event GROUP BY state ORDER BY state
                """).query().listOfRows();
    }
}
