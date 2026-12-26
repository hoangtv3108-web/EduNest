package com.edunest.backend.nhacno;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class SmsProviderTest {
    private static final String ACCOUNT = "AC" + "1".repeat(32);
    private static final String MESSAGE = "SM" + "2".repeat(32);
    private static final String URL = "https://api.twilio.com/2010-04-01/Accounts/" + ACCOUNT + "/Messages";
    private final SmsConfig config = new SmsConfig(true,true,false,"twilio",ACCOUNT,
            "SK"+"3".repeat(32),"fixture-secret","EduNest");
    private final RestClient.Builder builder = RestClient.builder().baseUrl("https://api.twilio.com");
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final SmsProvider provider = new TwilioSmsProvider(config,builder.build());

    @Test
    void acceptsOnlyProviderAcceptanceAndSeparatelyReadsDelivery() {
        server.expect(requestTo(URL+".json")).andExpect(method(HttpMethod.POST))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("From=EduNest")))
                .andRespond(withSuccess(body("queued","0","null"),MediaType.APPLICATION_JSON));
        server.expect(requestTo(URL+"/"+MESSAGE+".json")).andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(body("delivered","2","0.5"),MediaType.APPLICATION_JSON));
        assertThat(provider.submit("+84912345678","EduNest fixture").state()).isEqualTo(SmsProvider.State.SUBMITTED);
        var delivery = provider.status(MESSAGE);
        assertThat(delivery.state()).isEqualTo(SmsProvider.State.DELIVERED);
        assertThat(delivery.segments()).isEqualTo(2);
        assertThat(delivery.price()).isEqualByComparingTo("0.5");
        assertThat(delivery.currency()).isEqualTo("USD");
        server.verify();
    }

    @Test
    void rateLimitIsRetryableButServerErrorIsUncertain() {
        server.expect(requestTo(URL+".json")).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        server.expect(requestTo(URL+".json")).andRespond(withStatus(HttpStatus.BAD_GATEWAY));
        assertThat(provider.submit("+84912345678","EduNest fixture").state()).isEqualTo(SmsProvider.State.RETRY_PENDING);
        assertThat(provider.submit("+84912345678","EduNest fixture").state()).isEqualTo(SmsProvider.State.UNKNOWN);
        server.verify();
    }

    @Test
    void authenticationFailureIsDefinitiveAndMalformedAcceptanceIsUnknown() {
        server.expect(requestTo(URL+".json")).andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        server.expect(requestTo(URL+".json")).andRespond(withSuccess("{}",MediaType.APPLICATION_JSON));
        assertThat(provider.submit("+84912345678","EduNest fixture").state()).isEqualTo(SmsProvider.State.FAILED);
        assertThat(provider.submit("+84912345678","EduNest fixture").state()).isEqualTo(SmsProvider.State.UNKNOWN);
        server.verify();
    }

    @Test
    void normalizesVietnameseMobileButRejectsUnsupportedDestinations() {
        assertThat(ReminderContact.mobile("0912345678")).isEqualTo("+84912345678");
        assertThat(ReminderContact.mobile("+84 912 345 678")).isEqualTo("+84912345678");
        assertThat(ReminderContact.mobile("+12025550123")).isNull();
        assertThat(ReminderContact.mobile("090-abc-123")).isNull();
        assertThat(ReminderContact.mobile("")).isNull();
    }

    @Test
    void calculatesExtendedGsmMultipartAndUnicode() {
        assertThat(SmsText.size("a".repeat(160)).segments()).isEqualTo(1);
        assertThat(SmsText.size("[".repeat(154)).segments()).isEqualTo(3);
        assertThat(SmsText.size("ế".repeat(71))).isEqualTo(new SmsText.Size("UCS-2",71,2));
        assertThat(SmsText.size("😀".repeat(35)).units()).isEqualTo(70);
    }

    private static String body(String status,String segments,String price) {
        return """
                {"account_sid":"%s","sid":"%s","status":"%s","num_segments":"%s","price":%s,"price_unit":"USD"}
                """.formatted(ACCOUNT,MESSAGE,status,segments,price.equals("null") ? price : "\"-"+price+"\"");
    }
}
