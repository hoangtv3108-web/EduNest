package com.edunest.backend.nhacno;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.tenant.TenantContext;
import com.edunest.backend.util.ThoiGianVN;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@AutoConfigureMockMvc
class SmsOutboxTest {
    @Autowired SmsReminderRepository outbox;
    @Autowired NhacNoRepository historical;
    @Autowired NhatKyKiemToanService audit;
    @Autowired TransactionTemplate tx;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;

    private final UUID a = UUID.randomUUID();
    private final UUID b = UUID.randomUUID();
    private final UUID parent = UUID.randomUUID();
    private final UUID invoice = UUID.randomUUID();
    private final LocalDate day = ThoiGianVN.homNay();
    private final SmsProvider provider = mock(SmsProvider.class);
    private final EmailKenhNhacNo email = mock(EmailKenhNhacNo.class);
    private NhacNoService service;

    @BeforeEach
    void setup() {
        when(provider.ready()).thenReturn(true);
        when(email.ready()).thenReturn(true);
        Clock clock = Clock.fixed(day.atTime(9,0).atZone(ThoiGianVN.MUI_GIO).toInstant(), ThoiGianVN.MUI_GIO);
        service = new NhacNoService(outbox,historical,provider,email,
                new SmsConfig(true,true,true,"twilio","AC"+"1".repeat(32),"SK"+"2".repeat(32),"fixture","EduNest"),
                audit,tx,clock);
        in(a, () -> {
            tx.executeWithoutResult(s -> {
                jdbc.update("INSERT INTO tenant(id,ten_trung_tam) VALUES (?,'Fixture SMS')", a);
                jdbc.update("INSERT INTO phu_huynh(id,tenant_id,ho_ten,sdt_zalo,email) VALUES(?,?,'Fixture','0912345678','payer@example.invalid')", parent,a);
                UUID student = jdbc.queryForObject("INSERT INTO hoc_vien(tenant_id,phu_huynh_id,ho_ten) VALUES(?,?,'Fixture') RETURNING id", UUID.class,a,parent);
                UUID classroom = jdbc.queryForObject("INSERT INTO lop(tenant_id,ten_lop) VALUES(?,'Fixture') RETURNING id", UUID.class,a);
                UUID enrollment = jdbc.queryForObject("INSERT INTO ghi_danh(tenant_id,hoc_vien_id,lop_id) VALUES(?,?,?) RETURNING id",UUID.class,a,student,classroom);
                jdbc.update("INSERT INTO hoa_don_hoc_phi(id,tenant_id,ghi_danh_id,ky_hoc_phi,so_tien,han_dong) VALUES(?,?,?,'Kỳ fixture',150000,?)",
                        invoice,a,enrollment,day.plusDays(3));
            });
            service.settings(rules(true,2,20));
            service.consent(parent,true,true);
            return null;
        });
        sql(b, "INSERT INTO tenant(id,ten_trung_tam) VALUES(?,'Fixture tenant B')",b);
    }

    @AfterEach
    void teardown() {
        sql(a, "DELETE FROM tenant WHERE id=?",a);
        sql(b, "DELETE FROM tenant WHERE id=?",b);
    }

    @Test
    void simultaneousWorkersSubmitOnceOutsideTransactionAndNeverSendEmailAfterAcceptance() throws Exception {
        when(provider.submit(anyString(),anyString())).thenAnswer(invocation -> {
            assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
            return new SmsProvider.Result(SmsProvider.State.SUBMITTED, "SM"+"a".repeat(32),null,null,null,null);
        });
        Callable<KetQuaQuetNhacNo> run = () -> in(a, () -> service.quetVaNhac(day));
        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(run);
            var second = pool.submit(run);
            assertThat(first.get().soLuotXuLy()+second.get().soLuotXuLy()).isEqualTo(1);
        }
        assertThat(state()).isEqualTo("SUBMITTED");
        verify(provider,times(1)).submit(anyString(),anyString());
        verify(email,never()).sendFallback(anyString(), any(EmailNhacHocPhi.class));
        sql(a,"UPDATE sms_reminder_attempt SET next_check=now() WHERE provider_id IS NOT NULL");
        when(provider.status(anyString())).thenReturn(new SmsProvider.Result(SmsProvider.State.DELIVERED,
                "SM"+"a".repeat(32),null,1,new BigDecimal("0.25"),"USD"));
        scan();
        assertThat(state()).isEqualTo("DELIVERED");
        assertThat(read("SELECT actual_price::text FROM sms_reminder_attempt")).isEqualTo("0.250000");
        verify(provider,times(1)).submit(anyString(),anyString());
        verify(email,never()).sendFallback(anyString(), any(EmailNhacHocPhi.class));
    }

    @Test
    void consolidatedEmailSendsOnceForTheStudentAndOmitsPaidInvoices() throws Exception {
        when(provider.ready()).thenReturn(false);
        sql(a, "UPDATE hoa_don_hoc_phi SET ky_hoc_phi='2026-01' WHERE id=?", invoice);
        sql(a, """
                INSERT INTO hoa_don_hoc_phi(tenant_id,ghi_danh_id,ky_hoc_phi,so_tien,han_dong,trang_thai)
                SELECT tenant_id, ghi_danh_id, '2026-02',250000,han_dong,'CHUA_THANH_TOAN'
                FROM hoa_don_hoc_phi WHERE id=?
                """, invoice);
        sql(a, """
                INSERT INTO hoa_don_hoc_phi(tenant_id,ghi_danh_id,ky_hoc_phi,so_tien,han_dong,trang_thai)
                SELECT tenant_id, ghi_danh_id, '2026-03',900000,han_dong,'DA_THANH_TOAN'
                FROM hoa_don_hoc_phi WHERE id=?
                """, invoice);
        Callable<KetQuaQuetNhacNo> worker = () -> in(a, () -> service.quetVaNhac(day));
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (var result : pool.invokeAll(List.of(worker, worker))) result.get();
        }
        var message = org.mockito.ArgumentCaptor.forClass(EmailNhacHocPhi.class);
        verify(email).sendFallback(eq("payer@example.invalid"), message.capture());
        assertThat(message.getValue().plain()).contains("01/2026", "02/2026", "400.000 VNĐ")
                .doesNotContain("03/2026", "900.000");
        assertThat(read("SELECT count(*)::text FROM sms_reminder_attempt")).isEqualTo("1");
        assertThat(read("SELECT count(*)::text FROM sms_reminder_event WHERE state='CANCELLED'")).isEqualTo("1");
        verify(provider, never()).submit(anyString(), anyString());
    }

    @Test
    void changingAnotherInvoiceInvalidatesConfirmedEmailPreview() {
        when(provider.ready()).thenReturn(false);
        sql(a, """
                INSERT INTO hoa_don_hoc_phi(tenant_id,ghi_danh_id,ky_hoc_phi,so_tien,han_dong)
                SELECT tenant_id, ghi_danh_id, '2026-02',250000,han_dong
                FROM hoa_don_hoc_phi WHERE id=?
                """, invoice);
        String fingerprint = in(a, () -> service.preview(invoice).fingerprint());
        sql(a, "UPDATE hoa_don_hoc_phi SET so_tien=275000 WHERE ky_hoc_phi='2026-02'");
        assertThrows(ResponseStatusException.class, () -> in(a, () -> service.manual(invoice, fingerprint)));
        verify(email, never()).sendFallback(anyString(), any(EmailNhacHocPhi.class));
    }

    @Test
    void permanentRejectionUsesOneFallbackOnTheSameEvent() {
        when(provider.submit(anyString(),anyString())).thenReturn(SmsProvider.Result.of(SmsProvider.State.FAILED,"FIXTURE"));
        scan();
        scan();
        assertThat(state()).isEqualTo("SUBMITTED");
        assertThat(read("SELECT count(*)::text FROM sms_reminder_event")).isEqualTo("1");
        assertThat(read("SELECT count(*)::text FROM sms_reminder_attempt")).isEqualTo("2");
        verify(email,times(1)).sendFallback(anyString(), any(EmailNhacHocPhi.class));
    }

    @Test
    void unknownNeverRetriesAndInterruptedReservationDoesNotResend() {
        when(provider.submit(anyString(),anyString())).thenReturn(SmsProvider.Result.of(SmsProvider.State.UNKNOWN,"TIMEOUT"));
        scan();
        scan();
        assertThat(state()).isEqualTo("UNKNOWN");
        sql(a,"UPDATE sms_reminder_attempt SET state='PROCESSING',started_at=now()-interval '5 minutes'");
        sql(a,"UPDATE sms_reminder_event SET state='PROCESSING'");
        scan();
        assertThat(state()).isEqualTo("UNKNOWN");
        assertThat(read("SELECT provider_code FROM sms_reminder_attempt")).isEqualTo("INTERRUPTED");
        verify(provider,times(1)).submit(anyString(),anyString());
        verify(email,never()).sendFallback(anyString(), any(EmailNhacHocPhi.class));
    }

    @Test
    void retryReservesBudgetAndOverLimitFallsBackWithoutSecondSms() {
        in(a, () -> service.settings(rules(true,2,1)));
        when(provider.submit(anyString(),anyString())).thenReturn(SmsProvider.Result.of(SmsProvider.State.RETRY_PENDING,"RATE"));
        scan();
        assertThat(state()).isEqualTo("RETRY_PENDING");
        assertThat(in(a, service::overview).todaySegments()).isEqualTo(1);
        sql(a,"UPDATE sms_reminder_event SET next_at=now()");
        scan();
        verify(provider,times(1)).submit(anyString(),anyString());
        verify(email,times(1)).sendFallback(anyString(), any(EmailNhacHocPhi.class));
        assertThat(read("SELECT count(*)::text FROM sms_reminder_event")).isEqualTo("1");
    }

    @Test
    void paymentAfterManualQueueCancelsBeforeProviderCall() {
        in(a, () -> {
            var p = service.preview(invoice);
            assertThat(service.manual(invoice,p.fingerprint())).isTrue();
            assertThat(service.manual(invoice,p.fingerprint())).isFalse();
            return null;
        });
        sql(a,"UPDATE hoa_don_hoc_phi SET trang_thai='DA_THANH_TOAN',ngay_thanh_toan=? WHERE id=?",day,invoice);
        scan();
        assertThat(state()).isEqualTo("CANCELLED");
        verify(provider,never()).submit(anyString(),anyString());
        verify(email,never()).sendFallback(anyString(), any(EmailNhacHocPhi.class));
    }

    @Test
    void stalePhoneAuthorizationDoesNotApproveNewPhoneAndCrossTenantReadsStayEmpty() throws Exception {
        sql(a,"UPDATE phu_huynh SET sdt_zalo='0987654321' WHERE id=?",parent);
        assertThat(in(a, () -> service.contact(parent)).smsConfirmed()).isFalse();
        assertThrows(ResponseStatusException.class, () -> in(b, () -> service.contact(parent)));
        assertThrows(ResponseStatusException.class, () -> in(b, () -> service.preview(invoice)));
        scan();
        verify(provider,never()).submit(anyString(),anyString());
        verify(email,times(1)).sendFallback(anyString(), any(EmailNhacHocPhi.class));
        assertThat(in(b, service::history)).isEmpty();
        mvc.perform(get("/api/nhac-no/thong-bao").with(jwt().jwt(j -> j.claim("tenant_id",b.toString()))
                .authorities(new SimpleGrantedAuthority("ROLE_CENTER_ADMIN"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mvc.perform(get("/api/nhac-no/cai-dat").with(jwt().jwt(j -> j.claim("tenant_id",a.toString()))
                .authorities(new SimpleGrantedAuthority("ROLE_TEACHER"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void processesDueAndOverdueButPreservesHistoricalReminderChannel() {
        when(provider.submit(anyString(),anyString())).thenReturn(SmsProvider.Result.of(SmsProvider.State.SENT,null));
        sql(a,"UPDATE hoa_don_hoc_phi SET han_dong=? WHERE id=?",day,invoice);
        scan();
        assertThat(read("SELECT milestone FROM sms_reminder_event")).isEqualTo("0");
        sql(a,"UPDATE hoa_don_hoc_phi SET han_dong=? WHERE id=?",day.minusDays(3),invoice);
        scan();
        assertThat(read("SELECT count(*)::text FROM sms_reminder_event WHERE milestone='3'")).isEqualTo("1");
        sql(a,"INSERT INTO lich_su_nhac_no(tenant_id,hoa_don_id,ngay_nhac,kenh_gui,trang_thai) VALUES(?,?,?,'ZALO_ZNS','DA_GUI')",
                a,invoice,day.minusDays(5));
        assertThat(in(a, () -> service.layLichSu(20))).singleElement()
                .satisfies(entry -> {
                    assertThat(entry.kenhGui()).isEqualTo(KenhGui.ZALO_ZNS);
                    assertThat(entry.trangThai()).isEqualTo("DA_GUI");
                });
        verify(provider,times(2)).submit(anyString(),anyString());
    }

    @Test
    void emailQuotaSeparatesTenantLimitsAndSharesTheGlobalCounter() {
        var quotaDay = day.plusYears(3);
        in(a, () -> tx.execute(transaction -> {
            assertThat(outbox.reserveEmailQuota(quotaDay, 0, 2)).isFalse();
            assertThat(outbox.reserveEmailQuota(quotaDay, 1, 2)).isTrue();
            var event = jdbc.queryForObject("""
                    INSERT INTO sms_reminder_event(tenant_id, invoice_id, parent_id, period, milestone,
                       due_on, amount_due, reminder_day, state)
                    VALUES (?, ?, ?, 'fixture', '0', ?, 150000, ?, 'PENDING') RETURNING id
                    """, UUID.class, a, invoice, parent, quotaDay, quotaDay);
            jdbc.update("""
                    INSERT INTO sms_reminder_attempt(tenant_id, event_id, channel, state, seen_recipient, started_at)
                    VALUES (?, ?, 'EMAIL', 'UNKNOWN', 'masked', CAST(? AS date)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
                    """, a, event, quotaDay);
            assertThat(outbox.reserveEmailQuota(quotaDay, 1, 2)).isFalse();
            jdbc.queryForObject("SELECT set_config('app.tenant_id', ?, true)", String.class, b.toString());
            assertThat(outbox.reserveEmailQuota(quotaDay, 1, 2)).isTrue();
            assertThat(outbox.reserveEmailQuota(quotaDay, 1, 2)).isFalse();
            transaction.setRollbackOnly();
            return null;
        }));
    }

    @Test
    void missingTenantFailsClosed() {
        TenantContext.clear();
        assertThrows(IllegalStateException.class, () -> service.quetVaNhac(day));
        verify(provider,never()).submit(anyString(),anyString());
        verify(email,never()).sendFallback(anyString(), any(EmailNhacHocPhi.class));
    }

    @ParameterizedTest
    @ValueSource(ints = {100, 1000})
    void drainsNotificationBurstWithoutDuplicateAttempts(int jobs) throws Exception {
        var defaults = SmsSettings.defaults();
        in(a, () -> service.settings(new SmsSettings(true, false, List.of(-3),
                LocalTime.of(8, 0), LocalTime.of(19, 0), jobs * 3, jobs * 3, 2, 0,
                null, null, defaults.upcoming(), defaults.due(), defaults.overdue())));
        sql(a, """
                INSERT INTO hoa_don_hoc_phi(tenant_id,ghi_danh_id,ky_hoc_phi,so_tien,han_dong)
                SELECT tenant_id, ghi_danh_id, 'Benchmark ' || i, so_tien, han_dong
                FROM hoa_don_hoc_phi CROSS JOIN generate_series(2, ?) i WHERE id=?
                """, jobs, invoice);
        when(provider.submit(anyString(), anyString())).thenReturn(SmsProvider.Result.of(SmsProvider.State.SENT, null));
        Callable<KetQuaQuetNhacNo> worker = () -> in(a, () -> service.quetVaNhac(day));
        int created = 0;
        int processed = 0;
        int maxPendingAtSample = 0;
        long started = System.nanoTime();
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (int round = 0; round < 1 + jobs / 25 && processed < jobs; round++) {
                for (var result : pool.invokeAll(List.of(worker, worker), 45, java.util.concurrent.TimeUnit.SECONDS)) {
                    var scan = result.get();
                    created += scan.soHoaDonDenHan();
                    processed += scan.soLuotXuLy();
                }
                int pending = Integer.parseInt(read("SELECT count(*)::text FROM sms_reminder_event WHERE state='PENDING'"));
                maxPendingAtSample = Math.max(maxPendingAtSample, pending);
            }
        }
        double seconds = (System.nanoTime() - started) / 1_000_000_000.0;
        assertThat(created).isEqualTo(jobs);
        assertThat(processed).isEqualTo(jobs);
        assertThat(read("SELECT count(*)::text FROM sms_reminder_event WHERE state='SENT'")).isEqualTo("" + jobs);
        assertThat(read("SELECT count(*)::text FROM sms_reminder_attempt")).isEqualTo("" + jobs);
        assertThat(read("SELECT count(DISTINCT event_id)::text FROM sms_reminder_attempt")).isEqualTo("" + jobs);
        verify(provider, times(jobs)).submit(anyString(), anyString());
        verify(email, never()).sendFallback(anyString(), any(EmailNhacHocPhi.class));
        String metrics = read("""
                SELECT json_build_object(
                    'avg_wait_ms', avg(extract(epoch FROM a.started_at-e.created_at)*1000),
                    'p95_processing_ms', percentile_cont(.95) WITHIN GROUP
                        (ORDER BY extract(epoch FROM e.updated_at-a.started_at)*1000),
                    'avg_residence_ms', avg(extract(epoch FROM e.updated_at-e.created_at)*1000),
                    'retry_or_failed', count(*) FILTER (WHERE a.state <> 'SENT'))::text
                FROM sms_reminder_event e JOIN sms_reminder_attempt a ON a.event_id=e.id
                """);
        System.out.printf(java.util.Locale.ROOT,
                "PHASE6_QUEUE jobs=%d seconds=%.3f jobs_per_second=%.2f max_pending_between_rounds=%d %s%n",
                jobs, seconds, jobs / seconds, maxPendingAtSample, metrics);
    }

    private SmsSettings rules(boolean fallback, int retries, int daily) {
        var defaults = SmsSettings.defaults();
        return new SmsSettings(true,fallback,List.of(-3,0,3),LocalTime.of(8,0),LocalTime.of(19,0),
                daily,200,2,retries,new BigDecimal(100),new BigDecimal(10000),
                defaults.upcoming(),defaults.due(),defaults.overdue());
    }

    private void scan() { in(a, () -> service.quetVaNhac(day)); }
    private String state() { return read("SELECT state FROM sms_reminder_event"); }
    private String read(String query) { return in(a, () -> tx.execute(s -> jdbc.queryForObject(query,String.class))); }
    private void sql(UUID tenant, String statement, Object... args) {
        in(tenant, () -> tx.execute(s -> jdbc.update(statement,args)));
    }
    private static <T> T in(UUID tenant, Supplier<T> action) {
        TenantContext.set(tenant);
        try { return action.get(); }
        finally { TenantContext.clear(); }
    }
}
