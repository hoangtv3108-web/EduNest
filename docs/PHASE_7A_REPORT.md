# Báo cáo EduNest Phase 7A

Phase này chuẩn bị cấu hình và kiểm thử cô lập. Chi phí phát sinh từ các thao tác của Phase 7A là **0**. Không tạo tài nguyên cloud, đổi plan, tạo tài khoản/nạp tiền SMS, mua domain, chạy Terraform Apply, gửi SMS/email hoặc upload dữ liệu lên dịch vụ thật.

| Hạng mục | Kết quả |
|---|---|
| Bài sizing dưới giới hạn RAM | PASS trên Docker loopback. Tổng trần năm dịch vụ 2.892 MiB, 359 request, 8 VU, p95 45,42 ms, 100 tenant/10.000 học viên và một tenant xác thực. Không thấy OOM hoặc restart trong bài thử. |
| Kiểm soát email dự phòng | PASS hồi quy. STARTTLS yêu cầu, giới hạn 10 attempt/tenant và 100 toàn hệ thống theo ngày Việt Nam. Cờ gửi giữ tắt. |
| Backup và restore | PASS trên mô phỏng crypt offline. Phục hồi hai DB, role/grant và 9 migration Flyway. Kiểm tra checksum round-trip, từ chối bộ hỏng và chế độ cloud thiếu phê duyệt. |
| Hồi quy | 74 backend và 44 frontend đạt. TypeScript, JAR, Vite và build image backend đạt. Đã ổn định test dashboard lazy khi khởi tạo hoặc teardown mock. |
| Chi phí | Đã xác minh giá công khai AWS Singapore và tính dự toán 100, 1.000, 10.000 người đăng ký với giả định công khai. |

**Đề xuất pilot** là Lightsail 4 GB IPv4 General Purpose tại Singapore, 24 USD/tháng tiền gói. Ví dụ quy mô 100 tài khoản kèm 5 GB snapshot billable là 24,25 USD/tháng hoặc 291 USD/năm trước thuế. Gói 8 GB có thêm dung lượng và RAM với 44 USD/tháng, vẫn 2 vCPU. Bài 4 GB giới hạn tổng RAM container trên Docker Desktop và chưa xác minh sức chứa đầy đủ trên máy AWS.

## Công việc chủ dự án thực hiện sau khi chốt phạm vi

1. Xác nhận người sở hữu tài khoản, Region, credits/plan, ngân sách tối đa, người nhận cảnh báo 50/80/100%, cửa sổ chạy, chi phí gói và thuế. Duyệt domain hoặc hai subdomain sẵn có. Theo dõi Billing và inventory mọi Region.
2. Xác nhận trung tâm đứng tên, Brandname, nội dung CSKH, consent và hồ sơ dữ liệu. Xin báo giá bằng văn bản từ eSMS, MobiFone và VNPT. Chốt phí một lần, duy trì, đơn giá, segment và phí thất bại. Việc tích hợp nhà cung cấp mới và kích hoạt gửi thật đang **BLOCKED**.
3. Nếu duyệt Gmail cá nhân, dùng mailbox và cơ chế xác thực riêng cho EduNest. Duyệt thêm luồng Keycloak hoặc mailbox cảnh báo nếu cần. Thực hiện gửi thử vào địa chỉ đã duyệt sau khi chốt quota và quyền.
4. Duyệt nơi giữ backup off-host, quota, OAuth, người giữ khóa và quy trình khôi phục. Google Drive upload thật và S3 vẫn **BLOCKED** do chưa có phê duyệt. Xác minh điểm phục hồi ngoài host trước khi giao vận hành.
5. Cấp quyền triển khai cụ thể nếu muốn bước tiếp. Máy cloud, tài nguyên AWS, domain, đăng ký/nạp SMS, Workspace/Google One và các hành động trả phí đang **BLOCKED**. Các vấn đề bảo mật, WCAG và nghiệm thu người thật từ Phase 6 tiếp tục được theo dõi.

[Triển khai](COST_OPTIMIZED_DEPLOYMENT.md) · [Free Tier](AWS_FREE_TIER_GUIDE.md) · [Billing](AWS_BILLING_SAFETY.md) · [SMS](SMS_PROVIDER_COMPARISON.md) · [SMTP](GMAIL_SMTP_SETUP.md) · [Drive](GOOGLE_DRIVE_BACKUP_GUIDE.md) · [Dự toán](MONTHLY_COST_ESTIMATION.md) · [Bằng chứng](../evidence/phase7a/)
