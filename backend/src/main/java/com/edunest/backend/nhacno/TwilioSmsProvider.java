package com.edunest.backend.nhacno;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Component
class TwilioSmsProvider implements SmsProvider {
    private static final String MESSAGES = "/2010-04-01/Accounts/{account}/Messages";
    private final SmsConfig config;
    private final RestClient http;

    @Autowired
    TwilioSmsProvider(SmsConfig config) {
        this(config, client());
    }

    TwilioSmsProvider(SmsConfig config, RestClient http) {
        this.config = config;
        this.http = http;
    }

    private static RestClient client() {
        var jdk = java.net.http.HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
        var factory = new JdkClientHttpRequestFactory(jdk);
        factory.setReadTimeout(Duration.ofSeconds(8));
        return RestClient.builder().baseUrl("https://api.twilio.com").requestFactory(factory).build();
    }

    @Override
    public boolean ready() {
        return config.twilioReady();
    }

    @Override
    public Result submit(String phone, String text) {
        if (!ready()) return Result.of(State.FAILED, "SMS_NOT_CONFIGURED");
        var form = new LinkedMultiValueMap<String, String>();
        form.add("To", phone);
        form.add("From", config.brandname());
        form.add("Body", text);
        try {
            return decode(http.post().uri(MESSAGES + ".json", config.accountSid())
                    .headers(h -> h.setBasicAuth(config.apiKey(), config.apiSecret()))
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form)
                    .retrieve().body(JsonNode.class));
        } catch (RestClientResponseException e) {
            int status = e.getStatusCode().value();
            if (status == 429) return Result.of(State.RETRY_PENDING, "SMS_HTTP_429");
            if (status == 400 || status == 401 || status == 403 || status == 404) {
                return Result.of(State.FAILED, "SMS_HTTP_" + status);
            }
            return Result.of(State.UNKNOWN, "SMS_RESPONSE_UNCERTAIN");
        } catch (RestClientException e) {
            return Result.of(State.UNKNOWN, "SMS_TRANSPORT_UNCERTAIN");
        }
    }

    @Override
    public Result status(String messageId) {
        if (!ready() || !validId(messageId)) return Result.of(State.UNKNOWN, "LOOKUP_UNAVAILABLE");
        try {
            Result result = decode(http.get().uri(MESSAGES + "/{message}.json", config.accountSid(), messageId)
                    .headers(h -> h.setBasicAuth(config.apiKey(), config.apiSecret()))
                    .retrieve().body(JsonNode.class));
            return messageId.equals(result.messageId()) ? result : Result.of(State.UNKNOWN, "LOOKUP_MISMATCH");
        } catch (RestClientException e) {
            return Result.of(State.UNKNOWN, "LOOKUP_UNAVAILABLE");
        }
    }

    private boolean validId(String sid) {
        return sid != null && sid.matches("SM[0-9a-fA-F]{32}");
    }

    private Result decode(JsonNode body) {
        if (body == null || !validId(body.path("sid").asText())
                || !config.accountSid().equals(body.path("account_sid").asText())) {
            return Result.of(State.UNKNOWN, "SMS_RESPONSE_UNCERTAIN");
        }
        State state = switch (body.path("status").asText()) {
            case "accepted", "queued", "sending", "scheduled" -> State.SUBMITTED;
            case "sent" -> State.SENT;
            case "delivered" -> State.DELIVERED;
            case "failed", "undelivered", "canceled" -> State.FAILED;
            default -> State.UNKNOWN;
        };
        String currency = body.path("price_unit").asText();
        BigDecimal price = null;
        try {
            if (currency.matches("[A-Z]{3}")) {
                var amount = new BigDecimal(body.path("price").asText()).abs();
                if (amount.precision() - amount.scale() <= 10 && amount.scale() <= 6) price = amount;
            }
        } catch (NumberFormatException ignored) { /* actual cost unavailable */ }
        int segments = body.path("num_segments").asInt(0);
        String code = body.path("error_code").asText();
        return new Result(state, body.path("sid").asText(), code.matches("[0-9]{1,12}") ? code : null,
                segments > 0 && segments <= 100 ? segments : null, price, price == null ? null : currency);
    }
}
