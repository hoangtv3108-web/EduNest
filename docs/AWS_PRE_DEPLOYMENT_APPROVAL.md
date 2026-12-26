# Phiếu duyệt triển khai AWS EC2 Phase 7E

**BLOCKED.** Chủ dự án chưa duyệt mở tài nguyên. Release gate bảo mật và tải hỗn hợp xem [báo cáo 7D](PHASE_7D_SECURITY_RELEASE_REPORT.md). Phiếu này dành cho kiểm tra qua AWS Console, trước bước Launch.

| Console | Chủ dự án kiểm tra và ghi lại | Trạng thái |
| --- | --- | --- |
| Billing and Cost Management → Free Tier | Gói hiện tại là Free Plan, ngày kết thúc hiển thị, giới hạn và phạm vi gói | NOT VERIFIED |
| Billing and Cost Management → Credits | Số dư thực tế, ngày hết hạn từng khoản, nhóm dịch vụ và dòng phí được áp dụng | NOT VERIFIED |
| EC2 → Singapore (`ap-southeast-1`) → Launch instance (xem cấu hình) | Ubuntu 24.04 LTS **x86_64**, `t3.small`, 2 vCPU, 2 GiB. Kiểm tra loại được phép và AZ có cung ứng. Dừng trước Launch. | NOT VERIFIED |
| EC2 → cấu hình trước Launch | gp3 30 GiB, mã hóa, hiệu năng chuẩn, hành vi Delete on termination, một IPv4 public với điều kiện áp dụng đã xác nhận. CPU credits **Standard** cho pilot kiểm soát chi phí. | NOT VERIFIED |
| Billing → Free Tier/Credits, EC2 và VPC | Đối chiếu tài khoản có bao phủ EC2, EBS, IPv4 và data transfer theo cách dự tính. Tách phí ip, snapshot, egress và thuế nếu áp dụng. | NOT VERIFIED |
| Tài liệu và phê duyệt | Rà soát security gate, chủ sở hữu chi phí, ngày dừng, phương án rollback và phê duyệt ghi nhận bằng văn bản. | BLOCKED |

AWS liệt kê `t3.small` cho các tài khoản đủ điều kiện theo chương trình áp dụng với tài khoản mở từ 15/07/2025. Catalog và bảng instance types xác nhận họ T3 có ở Singapore. Điều kiện tài khoản và khả năng cung ứng theo AZ vẫn cần kiểm tra. Free Plan kết thúc khi hết sáu tháng hoặc dùng hết credit, tùy mốc nào đến trước. [EC2 Free Tier](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html) · [EC2 instance types theo Region](https://docs.aws.amazon.com/ec2/latest/instancetypes/ec2-instance-regions.html) · [AWS Free account plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)

## Tách môi trường

- Chuẩn bị secret riêng cho production, thiết lập Keycloak realm và admin riêng, dùng domain/TLS đã duyệt, kiểm tra trust proxy, security group và SSH theo quyền tối thiểu. Không mặc định cấp nhóm Docker hoặc sudo không mật khẩu cho tài khoản production.
- Gói triển khai chỉ gồm image đã duyệt, cấu hình production đã rà soát và checksum. Danh mục loại khỏi release gồm private key VM/SSH, mật khẩu thử, Keycloak fixture, thông tin transport thử, dataset/backup benchmark, secrets phát triển, CA và TLS chỉ dùng cho lab.
- Một lần kiểm tra màn hình cấu hình không cấp quyền thực hiện. Giữ Paid Plan, tài nguyên AWS và dispatch SMS/email ngoài phạm vi 7D. Đối chiếu [ước tính chi phí](MONTHLY_COST_ESTIMATION.md) và [hướng dẫn triển khai](AWS_EC2_DEPLOYMENT_GUIDE.md).

## Cập nhật remediation 7D

Remediation DB đạt trên lab. Phase 7E vẫn BLOCKED khi release, benchmark, Keycloak và issuer chưa nghiệm thu. [Final Release Acceptance](FINAL_RELEASE_ACCEPTANCE_REPORT.md) · [Bàn giao](HANDOVER_WITHOUT_CODEX.md)
