# Sổ tay vận hành EduNest

Trước khi xử lý, xác minh Compose project, host, môi trường và thời điểm trong log. Các lệnh dưới đây chỉ đọc. Khi phát sinh thay đổi, lưu mốc thời gian và kiểm tra lại cùng một tiêu chí.

| Sự cố | Dấu hiệu và lệnh kiểm tra | Xử lý và xác minh | Chuyển quản trị và thao tác cần tránh |
|---|---|---|---|
| Backend không khởi động | `docker compose ps`, `docker compose logs --tail=100 backend` | Sửa biến cấu hình hoặc kết nối theo lỗi. Kiểm tra health, Flyway và đăng nhập | Chuyển nếu lỗi migration. Tránh Flyway repair tự động |
| PostgreSQL mất kết nối | `pg_isready` trên host/port đã xác minh. Đọc log DB và disk | Khôi phục kết nối hoặc failover theo quy trình. Kiểm tra truy vấn mới, không chỉ TCP | Chuyển khi WAL hoặc disk lỗi. Giữ nguyên volume |
| Keycloak không khả dụng | Kiểm tra Endpoint OIDC discovery, login và log Keycloak | Xác minh DB, hostname, issuer và chứng chỉ. Thử đăng nhập mới rồi kiểm tra audience và role | Chuyển khi mapper hoặc keys sai. Giữ JWT validation bật |
| Nginx lỗi | `nginx -t` và log proxy, đo mã 502/504 | Sửa DNS/upstream hoặc template, validate trước khi reload rồi thử đường dẫn có xác thực | Chuyển nếu request lỗi qua Caddy. Giữ rule chặn Actuator |
| Caddy hoặc TLS lỗi | `caddy validate --config /etc/caddy/Caddyfile` và `curl -I` URL đã xác minh | Kiểm tra DNS, chứng chỉ, listener và proxy headers. Thử cả domain app và auth | Chuyển khi gia hạn TLS thất bại. Giữ key riêng ngoài log |
| API chậm | Đối chiếu p95, 5xx, mức tải, query plans và JVM GC | Khoanh vùng route, lock hoặc GC. Đo lại cùng dữ liệu sau khắc phục | Chuyển nếu ảnh hưởng nhiều tenant. Giữ RLS bật và tránh index chưa đo |
| Pool cạn | JMX/Micrometer active, pending và timeout. `pg_stat_activity` và wait type | Tìm giao dịch giữ connection. Khôi phục lưu lượng có kiểm soát và theo dõi pending | Chuyển khi chờ lock kéo dài. Tránh tăng pool tùy ý |
| CPU hoặc RAM cao | `docker stats --no-stream` và JMX heap/GC | Giảm tải hoặc batch. Xác nhận xu hướng sau khi phục hồi | Chuyển khi có OOM/restart lặp. Tránh heap vượt giới hạn container |
| Queue tồn đọng | Đếm trạng thái và tuổi job, kiểm tra log scheduler | Đối chiếu giờ gửi, rate limit và backlog qua từng chu kỳ | Chuyển khi `UNKNOWN` tăng. Tránh retry hàng loạt |
| SMS provider lỗi | Kiểm tra mã phân loại, queue và provider theo quyền | Tạm dừng gửi nếu cần. Đối soát trạng thái trước khi mở lại | Chuyển khi trạng thái không xác định. Giữ quy tắc fallback |
| SMTP lỗi | Kiểm tra cấu hình, kết nối và trạng thái attempt đã ghi | Khôi phục kết nối và xác minh bằng transport thử nghiệm | Chuyển khi có lỗi xác thực. Tránh gửi lại email dựa vào suy đoán |
| Backup thất bại | Exit code, log backup, quyền ghi và ổ đĩa | Giữ bản gần nhất, sửa nguyên nhân, chạy backup một lần rồi xác minh checksum | Chuyển nếu vượt ngân sách RPO. Tránh dọn bản tốt khi bản mới chưa xác minh |
| Cần phục hồi | So mốc nguồn, bộ backup, checksum và cấu hình đích | Khôi phục đích riêng, giữ scheduler/SMS/SMTP ở trạng thái tắt và kiểm thử hai tenant | Chuyển trước khi chuyển lưu lượng. Tránh restore đè nguồn |
| Nghi ngờ lộ dữ liệu | Lưu log liên quan, kiểm tra policy, vai trò và phạm vi tenant | Kích hoạt quy trình ứng phó, hạn chế truy cập bị ảnh hưởng, kiểm tra độc lập trước khi mở lại | Chuyển ngay cho quản trị bảo mật. Bảo toàn chứng cứ và giữ RLS bật |

[Giám sát](MONITORING_GUIDE.md) · [Sao lưu và khôi phục](BACKUP_RECOVERY_GUIDE.md)
