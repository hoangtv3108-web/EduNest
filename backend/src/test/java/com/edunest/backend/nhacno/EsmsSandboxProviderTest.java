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

class EsmsSandboxProviderTest {
    private static final String URL =
            "https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json/";
    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final SmsProvider provider = new EsmsSandboxProvider("fixture-key", "fixture-secret", builder.build());

    @Test
    void forcesSandboxOnTheDocumentedEndpointAndReportsOnlyAcceptance() {
        server.expect(requestTo(URL)).andExpect(method(HttpMethod.POST))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.Sandbox").value("1"))
                .andExpect(jsonPath("$.SmsType").value("2"))
                .andExpect(jsonPath("$.Brandname").value("Baotrixemay"))
                .andExpect(jsonPath("$.Phone").value("0912345678"))
                .andExpect(jsonPath("$.ApiKey").value("fixture-key"))
                .andExpect(jsonPath("$.SecretKey").value("fixture-secret"))
                .andExpect(jsonPath("$.Content").value(EsmsSandboxProvider.SAMPLE))
                .andRespond(withSuccess("{\"CodeResult\":\"100\",\"SMSID\":\"fixture-id\"}", MediaType.APPLICATION_JSON));

        var result = provider.submit("+84912345678", EsmsSandboxProvider.SAMPLE);
        assertThat(result.state()).isEqualTo(SmsProvider.State.SUBMITTED);
        assertThat(result.code()).isEqualTo("ESMS_SANDBOX_ACCEPTED");
        assertThat(result.messageId()).isNull();
        assertThat(provider.status("fixture-id").state()).isEqualTo(SmsProvider.State.UNKNOWN);
        server.verify();
    }

    @Test
    void rejectsNonSampleContentAndUnsupportedRecipientsBeforeHttp() {
        assertThat(provider.submit("0912345678", "arbitrary content").code())
                .isEqualTo("ESMS_SANDBOX_SAMPLE_REQUIRED");
        assertThat(provider.submit("+12025550123", EsmsSandboxProvider.SAMPLE).code())
                .isEqualTo("ESMS_VN_MOBILE_REQUIRED");
        server.verify();
    }

    @Test
    void exposesOnlySafeCodesForRejectedOrUncertainResponses() {
        server.expect(requestTo(URL)).andRespond(withSuccess(
                "{\"CodeResult\":\"146\",\"ErrorMessage\":\"sensitive message\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        assertThat(provider.submit("0912345678", EsmsSandboxProvider.SAMPLE))
                .isEqualTo(SmsProvider.Result.of(SmsProvider.State.FAILED, "ESMS_146"));
        assertThat(provider.submit("0912345678", EsmsSandboxProvider.SAMPLE))
                .isEqualTo(SmsProvider.Result.of(SmsProvider.State.UNKNOWN, "ESMS_HTTP_503"));
        server.verify();
    }
}
