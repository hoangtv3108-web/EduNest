# Kiến trúc thông báo SMS-first

```mermaid
flowchart LR
    A[Quản trị xem trước và xác nhận] --> O[Notification event trong PostgreSQL]
    S[Scheduler theo từng tenant] --> O
    O --> C[Claim và giữ chỗ ngân sách]
    C -->|Commit giao dịch| W[Dispatcher]
    W --> P[SmsProvider]
    P --> T[Twilio Message Resource]
    W -->|Khi đủ điều kiện| E[Email SMTP dự phòng]
    T -->|Tra cứu HTTPS theo SID đã lưu| R[Delivery attempt và trạng thái]
    E --> R
    R --> H[Notification Center và audit]
```

React tiếp tục dùng Keycloak OIDC PKCE và API theo vai trò. Spring Boot xác định tenant từ JWT đã kiểm tra audience. Job dùng TenantContext riêng mỗi trung tâm. V8 bổ sung `sms_reminder_settings`, `sms_reminder_contact`, `sms_reminder_event`, `sms_reminder_attempt`. Cả bốn có FORCE RLS. Khóa ngoại invoice, phụ huynh và event ghép tenant cùng ID. Lịch sử trước V8 chỉ dùng để đọc hoặc tránh nhắc trước hạn trùng.

Event là yêu cầu theo tenant, hóa đơn, nhãn kỳ chuẩn hóa và mốc ngày. Event chụp ID người nhận, ngày hạn và số tiền để loại yêu cầu đã cũ. Chỉ một sự kiện cho cùng hóa đơn/kỳ/mốc, kể cả đổi người nhận hoặc chuyển kênh. Attempt là mỗi lần thử gửi. Người nhận được che trong lịch sử. Tin mặc định không dùng tên học viên, tiền nợ, số điện thoại hoặc URL.

PostgreSQL tuần tự hóa giữ chỗ ngân sách theo hàng cài đặt tenant. Worker khóa sự kiện bằng FOR UPDATE SKIP LOCKED, kiểm tra lại hóa đơn, liên kết, cho phép liên hệ, thời gian và chi phí. Attempt PROCESSING được commit trước khi gọi provider. Worker lưu kết quả trong giao dịch khác. Claim dở quá hai phút chuyển UNKNOWN để tránh gửi lặp khi kết quả chưa chắc chắn.

Hai mặc định tắt là công tắc triển khai và công tắc scheduler. Mỗi tenant còn cần bật riêng và giữ cấu hình lịch, cửa sổ giờ, mẫu và giới hạn. Lịch tính theo Asia/Ho_Chi_Minh. Mốc mặc định khi tạo cài đặt là −3 ngày. Mốc 0, +3 hoặc +7 chỉ dùng khi trung tâm cấu hình. Tin thủ công dùng cùng mốc, giới hạn, dấu vết xem trước và job; thao tác xem trước không gửi tin.

## Mô hình người nhận hiện hành

Schema hiện liên kết một phụ huynh với học viên. Backend chỉ xét số di động hoặc Email đã lưu trên liên kết đó. Quản trị xác nhận ngoài ứng dụng rằng đã kiểm tra số và có quyền liên hệ. Chuẩn hóa số chỉ xác nhận định dạng. Nếu địa chỉ đã lưu thay đổi, xác nhận cũ không được tái sử dụng.

Chưa có quan hệ định danh nhiều giám hộ, vai trò người chịu trách nhiệm thanh toán riêng hoặc hồ sơ số điện thoại học viên. Cấu hình gửi cho các đối tượng đó chờ chủ dự án xác nhận mô hình dữ liệu và căn cứ liên hệ. Hệ thống không tự suy diễn người nhận từ tên hoặc số trùng.
