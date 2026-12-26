# Giám sát EduNest

Nginx chặn `/actuator/`. Kiểm tra `/actuator/health` từ mạng quản trị hoặc bên trong container. Để đo sâu khi cần, bật JMX cục bộ bằng `SPRING_JMX_ENABLED=true` và `MANAGEMENT_ENDPOINTS_JMX_EXPOSURE_INCLUDE=health,metrics` rồi dùng JConsole từ cùng tài khoản OS. Giữ JMX remote tắt và HTTP Actuator ở health. Tuỳ profile, kiểm tra metric nào có mặt trước khi xây dashboard.

| Tín hiệu | Nguồn | Ngưỡng khởi đầu cần hiệu chỉnh |
|---|---|---|
| Tỷ lệ lỗi, lưu lượng, độ trễ | Micrometer `http.server.requests` theo mẫu route và status. Nginx log theo cửa sổ thời gian | 5xx > 2% trong 5 phút và đủ mẫu. p95 học viên > 500 ms trên phép đo tương đương |
| JVM, CPU và RAM | `jvm.memory.used`, `jvm.gc.pause`, `process.cpu.usage`, OS RSS | Tương quan CPU, GC, RSS và latency qua nhiều cửa sổ |
| Pool | `hikaricp.connections.active`, `pending`, `max`, `acquire`, `timeout` | Pending liên tục hoặc timeout xuất hiện |
| PostgreSQL | `pg_stat_activity`, `pg_stat_database`, disk và query plans | Chờ lock và deadlock tăng hoặc dung lượng giảm theo xu hướng |
| Scheduler | Dòng `NhacNoScheduler` có tenant count, lỗi, số event và attempt, thời gian | Lỗi > 0 hoặc bỏ hai chu kỳ đã bật |
| Queue | Đếm theo state bằng tài khoản giám sát đã phân quyền, hoặc đọc trạng thái từng tenant hợp lệ | Backlog hoặc tuổi job cũ nhất tăng ba chu kỳ. `UNKNOWN` cần đối soát |
| Backup | Exit code, thông báo VERIFIED, tuổi snapshot, checksum bản ngoài host | Một lượt thất bại phải được xem xét. Cảnh báo theo RPO phê duyệt |
| Ngân sách SMS | Notification Overview cho quản trị tenant | Theo chính sách thông báo gần giới hạn của Phase 5 |

```sql
SELECT state, wait_event_type, count(*)
FROM pg_stat_activity WHERE datname = current_database()
GROUP BY state, wait_event_type;

SELECT deadlocks, numbackends, blks_read, blks_hit
FROM pg_stat_database WHERE datname = current_database();

SELECT state, count(*), min(created_at)
FROM sms_reminder_event GROUP BY state;
```

Role runtime chỉ thấy queue của tenant đã gắn transaction context. Thu thập số liệu toàn hệ thống qua quy trình quản trị riêng sau khi cấp quyền. Dùng labels hữu hạn như route, status, outcome và provider. Để JWT, OTP, OIDC callback query, số điện thoại, email, giá trị cá nhân và nội dung SQL có tham số ngoài metric và access log. Các ngưỡng ở đây chưa được xác nhận bằng hệ thống alert gửi ra ngoài.

Access log Nginx ghi timestamp, request ID, method, path, status, response bytes và request time. API phản hồi `X-Request-Id` ở Nginx để tra log gateway. Nội dung tìm kiếm học viên đi trong JSON body và callback OIDC được bỏ khỏi access log.

Caddy lọc hai trường URI và headers trong runtime log để lỗi upstream không ghi query callback hoặc thông tin xác thực. Log gateway Nginx cung cấp path và mã phản hồi cho việc đối chiếu. [Caddy log filters](https://caddyserver.com/docs/caddyfile/directives/log)
