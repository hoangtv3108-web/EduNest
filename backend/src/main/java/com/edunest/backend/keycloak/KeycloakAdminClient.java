package com.edunest.backend.keycloak;

import com.fasterxml.jackson.databind.JsonNode;
import java.net.URI;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

/**
 * Gọi Admin REST API của Keycloak bằng client "edunest-backend" (client_credentials, service account).
 * Dùng cho đăng ký trung tâm và vòng đời tài khoản EduNest.
 */
@Component
public class KeycloakAdminClient {

    private static final Logger log = LoggerFactory.getLogger(KeycloakAdminClient.class);
    private static final String ROLE_QUAN_TRI = "CENTER_ADMIN";

    private final KeycloakProperties props;
    private final RestClient http;

    public KeycloakAdminClient(KeycloakProperties props) {
        this.props = props;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.http = RestClient.builder().baseUrl(props.baseUrl()).requestFactory(factory).build();
    }

    /**
     * Tạo người dùng quản trị, gắn tenant_id và vai trò CENTER_ADMIN. Trả về id (claim "sub") của người dùng.
     * Ném 409 nếu email đã tồn tại, 502 nếu Keycloak lỗi.
     */
    public UUID taoQuanTriTrungTam(String email, String hoTen, String matKhau, UUID tenantId) {
        return taoTaiKhoan(email, hoTen, matKhau, tenantId, ROLE_QUAN_TRI);
    }

    public UUID taoTaiKhoanMoi(String email, String hoTen, UUID tenantId, String vaiTro) {
        if (!List.of("PARENT", "TEACHER").contains(vaiTro)) throw new IllegalArgumentException("Vai trò không được cấp");
        return taoTaiKhoan(email, hoTen, null, tenantId, vaiTro);
    }

    private UUID taoTaiKhoan(String email, String hoTen, String matKhau, UUID tenantId, String vaiTro) {
        UUID userId = null;
        try {
            String token = layTokenQuanTri();
            userId = taoNguoiDung(token, email, hoTen, matKhau, tenantId);
            ganVaiTro(token, userId, vaiTro);
            return userId;
        } catch (RuntimeException e) {
            xoaNguoiDungNeuCo(userId);
            if (e instanceof ResponseStatusException status && status.getStatusCode() == HttpStatus.CONFLICT) {
                throw status;
            }
            log.error("Keycloak Admin API lỗi: {}", e.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Không tạo được tài khoản trên hệ thống định danh");
        }
    }

    /** Xoá người dùng để bù trừ khi ghi DB thất bại. Không ném lỗi nếu xoá không được. */
    public void xoaNguoiDungNeuCo(UUID userId) {
        if (userId == null) {
            return;
        }
        try {
            http.delete()
                    .uri("/admin/realms/{realm}/users/{id}", props.realm(), userId)
                    .headers(h -> h.setBearerAuth(layTokenQuanTri()))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RuntimeException e) {
            log.error("Không xoá được người dùng Keycloak {} khi bù trừ: {}", userId, e.getClass().getSimpleName());
        }
    }

    private String layTokenQuanTri() {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "client_credentials");
        form.add("client_id", props.clientId());
        form.add("client_secret", props.clientSecret());
        JsonNode res = http.post()
                .uri("/realms/{realm}/protocol/openid-connect/token", props.realm())
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(JsonNode.class);
        return res.path("access_token").asText();
    }

    private UUID taoNguoiDung(String token, String email, String hoTen, String matKhau, UUID tenantId) {
        Map<String, Object> body = new HashMap<>(Map.of(
                "username", email,
                "email", email,
                "firstName", hoTen,
                "enabled", true,
                "emailVerified", false,
                "attributes", Map.of("tenant_id", List.of(tenantId.toString()))));
        if (matKhau == null) {
            String[] name = hoTen.split("\\s+", 2);
            if (name.length == 2) {
                body.put("firstName", name[1]);
                body.put("lastName", name[0]);
            }
            body.put("requiredActions", List.of("VERIFY_EMAIL", "UPDATE_PASSWORD"));
        } else {
            body.put("credentials", List.of(Map.of("type", "password", "value", matKhau, "temporary", false)));
        }

        ResponseEntity<Void> res = http.post()
                .uri("/admin/realms/{realm}/users", props.realm())
                .headers(h -> h.setBearerAuth(token))
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .onStatus(status -> status.value() == 409, (request, response) -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Email này đã được đăng ký");
                })
                .toBodilessEntity();

        URI location = res.getHeaders().getLocation(); // .../users/{id}
        if (location == null) {
            throw new IllegalStateException("Keycloak không trả về Location của người dùng mới");
        }
        String path = location.getPath();
        return UUID.fromString(path.substring(path.lastIndexOf('/') + 1));
    }

    private void ganVaiTro(String token, UUID userId, String tenVaiTro) {
        JsonNode role = http.get()
                .uri("/admin/realms/{realm}/roles/{name}", props.realm(), tenVaiTro)
                .headers(h -> h.setBearerAuth(token))
                .retrieve()
                .body(JsonNode.class);
        http.post()
                .uri("/admin/realms/{realm}/users/{id}/role-mappings/realm", props.realm(), userId)
                .headers(h -> h.setBearerAuth(token))
                .contentType(MediaType.APPLICATION_JSON)
                .body(List.of(role))
                .retrieve()
                .toBodilessEntity();
    }

    public record TrangThai(boolean enabled, boolean emailVerified, boolean choDatMatKhau, String email) {}

    public Map<String, TrangThai> trangThaiTrungTam(UUID tenantId) {
        return goi(() -> {
            String token = layTokenQuanTri();
            var result = new HashMap<String, TrangThai>();
            for (int first = 0; first < 5000; first += 100) {
                int offset = first;
                JsonNode page = http.get().uri(builder -> builder.path("/admin/realms/{realm}/users")
                        .queryParam("q", "tenant_id:" + tenantId).queryParam("first", offset).queryParam("max", 100)
                        .queryParam("briefRepresentation", false).build(props.realm()))
                        .headers(h -> h.setBearerAuth(token)).retrieve().body(JsonNode.class);
                if (page == null || !page.isArray()) throw new IllegalStateException("Thiếu dữ liệu Keycloak");
                for (JsonNode node : page) {
                    if (thuocTrungTam(node, tenantId)) result.put(node.path("id").asText(), trangThai(node));
                }
                if (page.size() < 100) break;
            }
            return result;
        });
    }

    public void guiLienKet(UUID id, UUID tenantId, String email, boolean datLaiMatKhau) {
        goi(() -> {
            String token = layTokenQuanTri();
            TrangThai status = trangThai(timTaiKhoan(token, id, tenantId));
            if (!status.enabled() || !email.equalsIgnoreCase(status.email()) || status.emailVerified() != datLaiMatKhau)
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Trạng thái hoặc email định danh đã thay đổi. Hãy tải lại danh sách.");
            var actions = datLaiMatKhau ? List.of("UPDATE_PASSWORD") : List.of("VERIFY_EMAIL", "UPDATE_PASSWORD");
            http.put().uri(builder -> builder.path("/admin/realms/{realm}/users/{id}/execute-actions-email")
                    .queryParam("client_id", "edunest-web").queryParam("lifespan", 3600).build(props.realm(), id))
                    .headers(h -> h.setBearerAuth(token)).contentType(MediaType.APPLICATION_JSON).body(actions)
                    .retrieve().toBodilessEntity();
            return null;
        });
    }

    public void doiKichHoat(UUID id, UUID tenantId, boolean enabled) {
        goi(() -> {
            String token = layTokenQuanTri();
            timTaiKhoan(token, id, tenantId);
            http.put().uri("/admin/realms/{realm}/users/{id}", props.realm(), id)
                    .headers(h -> h.setBearerAuth(token)).contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("enabled", enabled)).retrieve().toBodilessEntity();
            if (!enabled) http.post().uri("/admin/realms/{realm}/users/{id}/logout", props.realm(), id)
                    .headers(h -> h.setBearerAuth(token)).retrieve().toBodilessEntity();
            return null;
        });
    }

    private JsonNode timTaiKhoan(String token, UUID id, UUID tenantId) {
        var node = http.get().uri("/admin/realms/{realm}/users/{id}", props.realm(), id)
                .headers(h -> h.setBearerAuth(token)).retrieve()
                .onStatus(status -> status.value() == 404, (request, response) -> {
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy định danh");
                }).body(JsonNode.class);
        if (node == null || !thuocTrungTam(node, tenantId) || !id.toString().equals(node.path("id").asText()))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy định danh của trung tâm");
        return node;
    }

    private static boolean thuocTrungTam(JsonNode node, UUID tenantId) {
        var attribute = node.path("attributes").path("tenant_id");
        return attribute.isArray() && attribute.size() == 1 && tenantId.toString().equals(attribute.path(0).asText());
    }

    private static TrangThai trangThai(JsonNode node) {
        boolean needsPassword = false;
        for (JsonNode action : node.path("requiredActions")) {
            if ("UPDATE_PASSWORD".equals(action.asText())) needsPassword = true;
        }
        return new TrangThai(node.path("enabled").asBoolean(), node.path("emailVerified").asBoolean(),
                needsPassword, node.path("email").asText());
    }

    private static <T> T goi(java.util.function.Supplier<T> request) {
        try {
            return request.get();
        } catch (RestClientException e) {
            log.warn("Không gọi được Keycloak Admin API: {}", e.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Dịch vụ định danh hoặc gửi email chưa phản hồi");
        }
    }
}
