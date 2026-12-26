package com.edunest.backend.nhacno;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/** Standalone Sandbox transport. The live dispatcher cannot select it. */
final class EsmsSandboxProvider implements SmsProvider {
    private static final String ENDPOINT =
            "https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json/";
    private static final String BRAND = "Baotrixemay";
    static final String SAMPLE =
            "Cam on quy khach da su dung dich vu cua chung toi. Chuc quy khach mot ngay tot lanh!";

    private final String apiKey;
    private final String secretKey;
    private final RestClient http;

    EsmsSandboxProvider(String apiKey, String secretKey, RestClient http) {
        this.apiKey = apiKey;
        this.secretKey = secretKey;
        this.http = http;
    }

    @Override
    public boolean ready() {
        return validKey(apiKey) && validKey(secretKey);
    }

    @Override
    public Result submit(String phone, String text) {
        if (!ready()) return Result.of(State.FAILED, "ESMS_KEYS_REQUIRED");
        if (!SAMPLE.equals(text)) return Result.of(State.FAILED, "ESMS_SANDBOX_SAMPLE_REQUIRED");
        String mobile = ReminderContact.mobile(phone);
        if (mobile == null) return Result.of(State.FAILED, "ESMS_VN_MOBILE_REQUIRED");
        try {
            var body = http.post().uri(ENDPOINT).contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("ApiKey", apiKey, "SecretKey", secretKey,
                            "Phone", "0" + mobile.substring(3), "Brandname", BRAND,
                            "Content", SAMPLE, "SmsType", "2", "Sandbox", "1"))
                    .retrieve().body(JsonNode.class);
            String code = body == null ? "" : body.path("CodeResult").asText();
            return switch (code) {
                case "100" -> Result.of(State.SUBMITTED, "ESMS_SANDBOX_ACCEPTED");
                case "101", "104", "146" -> Result.of(State.FAILED, "ESMS_" + code);
                default -> Result.of(State.UNKNOWN, code.matches("[0-9]{1,3}")
                        ? "ESMS_" + code : "ESMS_RESPONSE_UNRECOGNIZED");
            };
        } catch (RestClientResponseException e) {
            return Result.of(State.UNKNOWN, "ESMS_HTTP_" + e.getStatusCode().value());
        } catch (RestClientException e) {
            return Result.of(State.UNKNOWN, "ESMS_TRANSPORT_UNCERTAIN");
        }
    }

    @Override
    public Result status(String messageId) {
        return Result.of(State.UNKNOWN, "ESMS_SANDBOX_NO_DELIVERY_STATUS");
    }

    private static boolean validKey(String value) {
        return value != null && !value.isBlank() && value.length() <= 512
                && value.chars().noneMatch(Character::isISOControl);
    }

    public static void main(String[] args) {
        try {
            byte[] input = System.in.readNBytes(4097);
            if (input.length == 0 || input.length > 4096) throw new IOException("Invalid input size");
            var request = new ObjectMapper().readTree(input);
            var client = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER)
                    .connectTimeout(Duration.ofSeconds(6)).build();
            var factory = new JdkClientHttpRequestFactory(client);
            factory.setReadTimeout(Duration.ofSeconds(12));
            var provider = new EsmsSandboxProvider(request.path("apiKey").asText(),
                    request.path("secretKey").asText(), RestClient.builder().requestFactory(factory).build());
            var result = provider.submit(request.path("phone").asText(), SAMPLE);
            System.out.println("eSMS Sandbox: " + result.state() + " (" + result.code() + ")");
            if (result.state() != State.SUBMITTED) System.exit(1);
        } catch (IOException | RuntimeException e) {
            System.err.println("eSMS Sandbox: input or local runtime failure.");
            System.exit(1);
        }
    }
}
