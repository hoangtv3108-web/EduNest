# Phase 7K · Rút khỏi cloud và bảo toàn dữ liệu

Chốt lịch rút khỏi cloud từ 7B, trước khi cấp máy. Mốc cuối là thời điểm đến sớm nhất giữa hết credit áp dụng, hết Free Plan, ngày dừng demo hoặc khoản usage có nguy cơ vượt ngân sách. Chừa thời gian thực tế cho export, kiểm tra restore và dọn tài nguyên trước mốc cuối. Dùng forecast, usage chưa lập hóa đơn và ngày hết hạn credits, vì Budgets có độ trễ. Nếu giá hoặc khả năng áp dụng credit thay đổi, giữ demo cục bộ trong khi chủ dự án đánh giá lại. [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) · [AWS Free Tier](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)

## Trước khi dừng

1. Chủ dự án xác nhận thời điểm cuối, quyền thao tác, account, Region, resource ID và người giữ bản sao. Demo cục bộ và ảnh/tài liệu có dữ liệu giả tiếp tục dùng được nếu cần bảo vệ đồ án sau khi host đã dừng.
2. Đóng ingress ngoài phạm vi bảo trì và khóa ghi, đồng bộ danh tính và nghiệp vụ. Giữ scheduler, SMS và fallback tắt. Ghi trạng thái các job cần đối soát; `UNKNOWN` hoặc attempt đã commit cần xác minh trước bất kỳ xử lý lại nào.
3. Theo workflow đã kiểm chứng, chụp PostgreSQL app, PostgreSQL Keycloak, roles/grants, Flyway, RLS và queue, giữ cấu hình và tham chiếu image. Copy một bộ mã hóa sang Drive nếu đã duyệt và một bộ độc lập đến thiết bị chủ dự án. Lưu khóa crypt riêng. Nếu không có Drive hoặc hết quota, ưu tiên bản sao ngoài máy chủ đã được duyệt. Giữ bản tốt gần nhất xuyên suốt. [Backup Phase 6](BACKUP_RECOVERY_GUIDE.md) · [Rclone Crypt](GOOGLE_DRIVE_BACKUP_GUIDE.md)
4. Xác nhận marker và SHA-256, rồi restore vào môi trường riêng. Kiểm tra vai trò, danh tính, số lượng nghiệp vụ, Flyway, RLS không có context và queue với kênh gửi tắt. Ghi thời điểm snapshot, kiểm chứng restore, người duyệt và bản backup cuối đủ điều kiện. Nếu restore lỗi, giữ nguyên các bản tốt và báo chủ dự án ngay để quyết định trước mốc hết credit.

## Đóng tài nguyên đã duyệt

1. Thu hồi quyền truy cập demo và dừng DNS trỏ về IP sẽ trả lại. Xác nhận tài nguyên bằng ID, tag và Region trước khi xóa. Chỉ xóa máy sau khi người có thẩm quyền duyệt và bản sao phục hồi đạt.
2. Lightsail vẫn tính phí instance đã Stop. Sau khi xóa instance, kiểm tra riêng IP tĩnh, disk và snapshot còn tồn tại. Xử lý theo phê duyệt, bảo toàn bản sao tốt. Kiểm tra thêm mọi Region và các dịch vụ toàn cầu, gồm EC2, EBS, IPv4, log/metrics hoặc bucket nếu có từ trước. Không xóa tài nguyên của dự án khác, volume local hoặc bản sao duy nhất. [Tính phí Lightsail](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-frequently-asked-questions-faq-billing-and-account-management.html) · [Tài nguyên còn lại sau khi xóa](https://docs.aws.amazon.com/lightsail/latest/userguide/delete-an-amazon-lightsail-instance.html)
3. Thu hồi khóa SSH, OAuth/token DNS, Gmail App Password/SMTP và Twilio credentials đã phát riêng cho pilot theo phê duyệt. Giữ quyền đọc tối thiểu của người phục hồi đối với bộ crypt còn dùng. Tắt workflow phát hành đã duyệt và kiểm tra gia hạn domain nếu có.
4. Đối chiếu Bills/Cost Explorer sau chu kỳ cập nhật và hóa đơn cuối. Kiểm tra khoản phí chưa ghi, thuế, credit thực áp dụng, phí tồn lưu và người theo dõi. Chỉ ghi **0 VNĐ thực tế** khi có bằng chứng hóa đơn/tài khoản. [Billing Dashboard](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/view-billing-dashboard.html)

Các hành động tạo hoặc xóa tài nguyên, thay đổi DNS, thu hồi quyền và gửi/upload thật đều chờ phê duyệt tương ứng. Phiên này không thực hiện exit trên tài khoản thật.
