# Sao lưu và khôi phục EduNest

Mỗi bộ sao lưu chứa hai archive custom PostgreSQL cho EduNest và Keycloak, danh sách role toàn cụm bỏ mật khẩu, metadata UTC và SHA-256. Archive bao gồm dữ liệu, Flyway, extension trong từng CSDL, chính sách RLS, owner và grants. PostgreSQL chụp snapshot riêng cho từng CSDL. Khi cần điểm phục hồi nhất quán giữa danh tính và nghiệp vụ, hãy dừng đăng ký, thay đổi danh tính và các luồng ghi liên quan trong thời gian lấy cặp snapshot. [Tài liệu PostgreSQL về logical backup](https://www.postgresql.org/docs/18/backup-dump.html)

## Sao lưu theo yêu cầu

1. Dùng cấu hình Compose và secret do quản trị viên cấp cho hệ thống cần sao lưu. Tài khoản PostgreSQL phải đọc được dữ liệu dưới FORCE RLS. Xác minh quyền thư mục backup và dung lượng trên storage đích.
2. Chạy một lần trực tiếp qua service backup. Trong lệnh dưới, `--no-deps` dùng khi DB đang khỏe và đã xác định đúng Compose project.

   ```sh
   docker compose -f docker-compose.prod.yml run --rm --no-deps backup --once
   ```

3. Kiểm tra exit code và dòng `[backup] VERIFIED`. Script đọc lại toàn bộ hai archive, kiểm tra checksum rồi công bố cả bộ bằng thao tác đổi tên thư mục. Retention mặc định 14 ngày, ngưỡng trống mặc định 100 MiB. Giữ bản cũ khi lượt mới thất bại. Thiết lập ngưỡng dung lượng cao hơn dựa trên kích thước hai dump và tăng trưởng thực tế.
4. Lưu một bản mã hóa ngoài host, giới hạn quyền đọc và kiểm tra checksum sau khi chuyển. Dùng kiểm tra lịch chạy và tuổi của bộ đã xác minh để cảnh báo qua kênh được phê duyệt. Lưu bản triển khai, cấu hình Compose/Nginx/Caddy, theme Keycloak, realm bootstrap và tham chiếu secret manager theo phiên bản. Đặt các dump cạnh nhau theo đúng bộ.

Profile `backup` giữ lịch ở trạng thái chờ kích hoạt khi chạy Compose thông thường. Sau phê duyệt, bật đúng service bằng `docker compose -f docker-compose.prod.yml --profile backup up -d backup`. Kiểm tra log và thời gian của bộ sao lưu thực tế trước khi thiết lập cảnh báo tuổi backup.

## Khôi phục vào cụm đích độc lập

1. Tạo cụm PostgreSQL trống, dùng tài khoản bootstrap riêng. Kiểm tra host, port, version, extensions, locale/collation và dung lượng. Dùng `sha256sum -c SHA256SUMS` trong thư mục bộ backup đã tin cậy.
2. Kiểm tra nội dung `roles.sql` và khôi phục role trước. Archive này có thể chứa role quản trị và membership của cụm nguồn. Nếu bootstrap role cùng tên, đối chiếu thuộc tính và membership rồi hòa giải xung đột trước khi chạy. Cấp mật khẩu được quản lý riêng cho owner, runtime và Keycloak nếu xác thực bằng mật khẩu. Xác minh runtime role có `NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE`.
3. Trên cụm trống, chạy `pg_restore --create --exit-on-error -d postgres app.dump` và tương tự với `keycloak.dump`. Chỉ truyền host/port của cụm đích. `--create` bảo toàn tên, owner, thiết lập và quyền cấp ở cấp DB. Khi restore lỗi giữa chừng, dùng cụm đích mới cho lần thử lại. [Tài liệu PostgreSQL về role và grants](https://www.postgresql.org/docs/18/app-pg-dumpall.html)
4. Khởi động Keycloak cùng bản đã chụp và mount theme EduNest. DB Keycloak chứa user ID, thông tin xác thực, keys, role, groups, client, mappers và tenant attributes. Realm export là cấu hình phục vụ bootstrap và đối chiếu. Giữ nguyên issuer, các URL cần thiết và secrets để đăng nhập và xác thực JWT nhất quán với `tai_khoan.keycloak_sub`.
5. Khởi động Backend và Frontend với `NOTIFICATION_ENABLED=false`, `NOTIFICATION_SCHEDULER_ENABLED=false`, `SMS_ENABLED=false` và `EMAIL_FALLBACK_ENABLED=false`. So sánh snapshot từng bảng và từng tenant, số hóa đơn đã thanh toán, công nợ, điểm danh, audit và trạng thái outbox. Thử đăng nhập hai tenant, kiểm tra quyền runtime và dấu hiệu connection pool thay đổi tenant an toàn.
6. Đối soát các trạng thái `PROCESSING`, `UNKNOWN` và các lệnh gửi đang theo dõi với nhà cung cấp theo hồ sơ vận hành. Duyệt tập job đủ điều kiện trước khi mở lại scheduler và transport.

RPO 24 giờ và RTO 60 phút là mục tiêu đề xuất. Tuổi của bản tốt gần nhất dựa trên lần chụp và sao lưu ngoài host, không suy từ lịch danh nghĩa. RTO toàn dịch vụ tính từ kích hoạt quy trình đến đăng nhập và xác minh dữ liệu sau restore, gồm thời gian lấy archive, cấp secrets và chuyển lưu lượng nếu có.
