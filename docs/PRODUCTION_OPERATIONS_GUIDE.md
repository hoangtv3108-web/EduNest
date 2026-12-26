# Vận hành EduNest production 2 GiB

Chỉ triển khai sau khi [Final Release Acceptance](FINAL_RELEASE_ACCEPTANCE_REPORT.md) và [AWS approval](AWS_PRE_DEPLOYMENT_APPROVAL.md) được duyệt. Giữ AWS Phase 7E BLOCKED khi thiếu digest đã scan, benchmark đạt, domain hoặc phê duyệt. [Hướng dẫn thao tác từng bước](HANDOVER_WITHOUT_CODEX.md)

| Hạng mục | Tài liệu và công cụ |
| --- | --- |
| AWS Singapore, t3.small, gp3, IPv4 và chi phí | [Hướng dẫn EC2](AWS_EC2_DEPLOYMENT_GUIDE.md) · [Dự toán](MONTHLY_COST_ESTIMATION.md) |
| Ubuntu và Docker | [Cài Docker từ repository chính thức](../infra/deployment/install-docker-ubuntu.sh). Dùng tài khoản có quyền phù hợp. Không tự cấp nhóm Docker hoặc sudo. |
| Release và cấu hình | Build AMD64 ở workstation. Giao tar, SHA-256 và digest từng image. Ghép [base production](../docker-compose.prod.yml), [profile 2 GiB](../infra/deployment/compose.2gb.yml), [overlay production](../infra/deployment/compose.2gb-production.yml) và [.env.example](../.env.example). |
| Khởi chạy, cập nhật, rollback và kiểm tra HTTPS | [Script production](../infra/deployment/production.sh). Trước khi đổi release, lưu Compose/env tham chiếu và snapshot đã xác minh. Rollback app với image và cấu hình tương ứng. Nếu migration làm release cũ không tương thích, phải diễn tập phục hồi DB riêng trước khi chuyển dữ liệu thật. |
| Backup và restore | [Runbook](BACKUP_RECOVERY_GUIDE.md) · [Backup](../infra/backup/backup.sh) · [Restore thử tách mạng](../infra/backup/restore-isolated.sh). Kiểm tra cả PostgreSQL app và Keycloak. Xác nhận tenant, RLS, schema, queue và đăng nhập trước khi sử dụng bản phục hồi. |
| DuckDNS và HTTPS | Dùng hai hostname khác nhau cho app và auth, cập nhật IPv4 sau phê duyệt DNS. Dùng Caddy ACME. Kiểm tra A/AAAA, đổi máy thì kiểm IP trước, giữ admin Keycloak ngoài public. [Hướng dẫn triển khai](DEPLOYMENT_GUIDE.md) |
| Gmail SMTP | Giữ tắt notification thật theo mặc định. Khi được duyệt, cấu hình mailbox chuyên dụng, App Password/OAuth theo [hướng dẫn Gmail](GMAIL_SMTP_SETUP.md) và kiểm tra từng nhánh Keycloak/App riêng. |
| Rclone Crypt và Drive | [Hướng dẫn Google Drive](GOOGLE_DRIVE_BACKUP_GUIDE.md) · [Script mã hóa](../infra/backup/offhost.sh). Cất mật khẩu crypt riêng và giữ một bản backup độc lập. Chỉ upload sau khi có quyền và chốt nơi lưu. |
| Nghiệm thu | [Checklist production](PRODUCTION_RELEASE_CHECKLIST.md) · [Release acceptance](FINAL_RELEASE_ACCEPTANCE_REPORT.md) |

## Xử lý lỗi thường gặp

- **Issuer/audience sai hoặc 401 sau đăng nhập.** So khớp discovery issuer với `AUTH_DOMAIN`, redirect URI và auth URL đã bake vào frontend. Xác minh JWT `aud=edunest-api`, S256, web origin và thời gian đồng bộ. Tránh ghi token hoặc config có secret vào log hỗ trợ.
- **Flyway không khởi động.** Kiểm tra DB readiness, role migration và DB url. Đọc log migration, đối chiếu version/checksum, và diễn tập với snapshot trước khi sửa. Giữ runtime role không có quyền viết Flyway history.
- **Caddy chưa có cert.** Kiểm tra A/AAAA, SSH scope, ingress TCP 80/443, đồng bộ thời gian, permission volume Caddy và log ACME. Điều kiện TLS public phải qua kiểm tra trên domain thật.
- **Chậm hoặc thiếu tài nguyên.** Đối chiếu p95 theo cửa sổ, CPU credit Standard, `MemAvailable`, swap, PSI và disk. File Excel 2 GiB tối đa 250 dòng dữ liệu, import tuần tự. Tra SHA-256 nếu timeout.
- **Backup lỗi.** Kiểm tra volume, dung lượng và `SHA256SUMS`. Chỉ dùng thư mục snapshot đã publish, chạy restore tách mạng riêng trước khi phục hồi production.
