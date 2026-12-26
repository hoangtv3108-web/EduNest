# Backup off-host qua Google Drive

Lấy bộ Phase 6 gồm hai PostgreSQL dump custom đã nén, roles không có mật khẩu, metadata và SHA-256. Sau khi dừng luồng ghi liên quan để đồng bộ danh tính và nghiệp vụ, chạy backup cục bộ và kiểm tra log `VERIFIED`. Dùng bộ đã xác minh để công bố ngoài host. [Backup Phase 6](BACKUP_RECOVERY_GUIDE.md)

## Chuẩn bị sau phê duyệt

1. Xác nhận quyền xử lý và lưu trữ, người giữ mật khẩu, Region lưu dữ liệu nếu xác định được và quota tài khoản. Google cá nhân có tối đa 15 GB dùng chung Drive, Gmail, Photos. Đo dung lượng khả dụng trước khi chọn retention. [Google Storage](https://support.google.com/mail/answer/6374270)
2. Trên host được duyệt, dùng `rclone config` tạo Drive remote với OAuth của chủ dự án. Ưu tiên `drive.file` nếu workflow và cơ chế phục hồi truy cập được thư mục đã tạo. Chọn thư mục riêng, giới hạn chia sẻ. Tạo một remote `crypt` trỏ vào thư mục đó, mã hóa cả tên và nội dung, dùng hai bí mật đủ mạnh. Giữ một bản thông tin khôi phục và khóa độc lập với host và Drive, giới hạn ACL file cấu hình. [Rclone Drive](https://rclone.org/drive/) · [Rclone Crypt](https://rclone.org/crypt/)
3. Sau phê duyệt cho đúng tập dữ liệu, đặt `BACKUP_RCLONE_CONFIG` vào cấu hình riêng, `BACKUP_CRYPT_REMOTE` vào alias crypt và `BACKUP_OFFHOST_APPROVED=yes` trong tiến trình được duyệt. Chạy `sh infra/backup/offhost.sh push-approved <set-id> <local-set-dir>`. Script tải qua crypt, đọc lại và xác minh SHA-256 rồi đánh dấu `VERIFIED`. Chạy backup định kỳ chỉ sau khi duyệt.
4. Khôi phục bằng `sh infra/backup/offhost.sh fetch-approved <set-id> <new-empty-path>`, trên đường dẫn riêng chưa tồn tại. Script chỉ lấy bộ có marker đúng rồi xác minh checksum trước khi xuất bộ file. Thực hiện restore roles, hai DB, kiểm tra Flyway, RLS, grants và Keycloak theo hướng dẫn Phase 6. SMS, SMTP và scheduler giữ tắt trong drill.

## Retention và cảnh báo

Giữ 14 ngày cục bộ theo Phase 6 và đề xuất 14 bộ ngày ngoài host nếu quota cho phép, hiệu chỉnh theo RPO và dung lượng thực tế. Script off-host không tự xóa hoặc đồng bộ xóa. Chủ dự án chỉ dọn khi đã kiểm tra các bản thay thế và xác nhận giữ lại ít nhất bản tốt mới nhất. Dùng exit code, tuổi của marker thành công và log `[offhost] FAILED` để cảnh báo cục bộ. Email cảnh báo qua Gmail chỉ chứa trạng thái và mốc UTC sau phê duyệt. Khi mất OAuth hoặc mất khóa, ưu tiên bản cục bộ còn tốt và xử lý xác thực dữ liệu trước khi ghi đè cấu hình.

S3 là phương án tùy chọn sau duyệt. Dùng crypt trên remote S3 được cấp quyền tối thiểu và chốt Region, giá lưu trữ, request, versioning, retrieval và egress trước khi tạo bucket. [AWS S3 Pricing](https://aws.amazon.com/s3/pricing/)

Đã thử round-trip bằng crypt trên ổ cục bộ với Docker `--network none`, chặn chế độ cloud thiếu phê duyệt, từ chối dump bị sửa và restore hai DB tổng hợp. Lượt mới giữ 100 tenant, 10.000 học viên, 9 migration Flyway, 3 danh tính Keycloak và quyền runtime của bộ đếm quota. Drive thật, quota cho tài khoản đích và Gmail alert chưa chạy. [Restore V9](../evidence/phase7a/backup-v9.log) · [Restore bản Phase 6](../evidence/phase7a/offhost-restore.log) · [Thử tải lại và guard](../evidence/phase7a/offhost-regression.log)
