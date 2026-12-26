# Thay đổi bảo mật và triển khai

## JWT và Keycloak

Hai realm JSON thêm Audience mapper `edunest-api-audience` trên client `edunest-web`. Audience tùy chỉnh là `edunest-api`, chỉ đưa vào access token. Backend yêu cầu audience này, chữ ký từ JWKS, issuer, hạn dùng, sub và claim loại Bearer của Keycloak. TenantContextFilter chỉ đọc UUID chuẩn trong claim đã xác thực. Vai trò ứng dụng giới hạn ở CENTER_ADMIN, TEACHER và PARENT.

Realm đã tồn tại cần cập nhật mapper qua quy trình quản trị Keycloak trước khi rollout backend. Realm import khi khởi động có thể bỏ qua realm đã tồn tại. Xác minh một phiên đăng nhập mới và token refresh có audience mong đợi, sau đó rollout backend. Token cũ thiếu audience sẽ cần được làm mới hoặc đăng nhập lại. Khi rollback, quay về backend tương thích trước khi gỡ mapper; token mang thêm audience vẫn tương thích với phiên bản trước.

## PostgreSQL

Flyway V7 thêm 7 khóa duy nhất phục vụ 10 FK tổ hợp và hạn chế EXECUTE thủ tục quản trị RLS. Không sửa V1–V6 hoặc dữ liệu cũ. Xác minh catalog, đối soát ID quan hệ, sau đó cân nhắc VALIDATE từng FK theo lịch migration. Rollback dùng migration kế tiếp được duyệt, gỡ FK mới trước khóa duy nhất tương ứng. Chỉ phục hồi grant thủ tục nếu có quy trình vận hành cần quyền đã thu hồi. Giữ các FK, policy và quyền ban đầu của owner. Không sửa checksum hoặc cơ sở dữ liệu đang vận hành tại bước kiểm thử.

## Nginx

Dev và prod bỏ request callback OIDC khỏi access log. Nginx prod giữ Permissions-Policy cho trang SPA. Smoke Windows dùng bản Vite đã build và chạy qua Keycloak, PostgreSQL cục bộ. [Bằng chứng](../evidence/phase4-security/verification.md)

## Ứng dụng và build

Thay đổi tập trung ở `ApiJwtConfig`, `SecurityConfig`, filter và transaction manager theo tenant, scheduler, upload, CsvWriter và tokenStore. Bổ sung hồi quy Java cho JWT ký RSA, truy cập theo tài nguyên, pool, job, FK và CSV. Mở rộng test CH1 với URL đối chứng dùng riêng cho test. Frontend khóa phiên bản Vite, plugin React và Vitest đã vá. Docker build, CI và hướng dẫn local dùng Node 24. UI và quy tắc học phí tiếp tục theo Phase 3.

Các thao tác rollout realm và DB ở trên chỉ là quy trình cho lần triển khai được cấp phép. Chưa dùng thông tin cấu hình thật để triển khai.
