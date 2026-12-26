# Chuẩn bị pilot EduNest trên AWS EC2

**7E BLOCKED.** Phương án ưu tiên xem xét là một Amazon EC2 `t3.small` Linux Ubuntu 24.04 LTS x86_64 tại Singapore, 2 GiB, 2 vCPU, root gp3 dự kiến 30 GiB. Lightsail 2 GB là phương án so sánh. Quyền tạo, giá theo account, phần credit thực thanh toán, thuế và dung lượng đĩa còn cần xác nhận. [EC2 T3](https://aws.amazon.com/ec2/instance-types/t3/) · [Dự toán](MONTHLY_COST_ESTIMATION.md)

## Kiểm tra 7B và 7D

- Xác minh Free Plan, thời hạn 30/04/2027 theo lần xác minh gần nhất, quyền cho đúng SKU ở Singapore và credit đủ trả cả EBS, IPv4, egress, thuế và chi phí giữ lại khi kết thúc pilot. Giữ mức cảnh báo Budget 50/80/100 theo kế hoạch. Budget có độ trễ. [AWS Billing](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)
- T3 small có baseline **20% mỗi vCPU**, tích lũy 24 credit/giờ. Ưu tiên chế độ **Standard** khi duyệt để tránh khoản CPU surplus của Unlimited. Kiểm tra startup/login burst và soak khi CPU credit thấp. Đo `CPUUtilization`, `CPUCreditBalance` và các metric surplus nếu xem xét Unlimited. VM cục bộ đo khả năng chạy với 2 vCPU cố định. [CPU credits](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-credits-baseline-concepts.html)
- Sau benchmark, root dùng khoảng 8,7 GiB, Docker báo 2,617 GB image (gồm hello-world) và 86,33 MB volume. Điều này hỗ trợ dự toán 30 GiB cho bootstrap. Cần kiểm tra tăng trưởng DB/WAL, backup staging, log rotation và thời điểm giữ hai release trước khi chốt 30 GiB lâu dài. Xác minh tập lệnh CPU của AMI/instance trước khi dùng Keycloak. [Số liệu sau kiểm thử](../evidence/phase7a2-full-vm/final-execution/vm-queue-suite.log)

## Triển khai sau duyệt

1. Chốt account, Region, AMI Ubuntu chính thức x86_64, cấu hình credit, volume gp3 mã hóa, dự phòng, cửa sổ pilot và mốc dừng. Dùng Security Group giới hạn SSH theo IP quản trị. Chỉ mở 80/443 theo từng gate và kiểm tra IPv4/IPv6 riêng. Giữ PostgreSQL, Keycloak admin và backend ở mạng nội bộ. [Security Groups](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-security-groups.html)
2. Dùng SSH host key và key riêng. Build trên laptop, đối chiếu checksum và image platform trước khi load. Dùng Compose 2 GB, profile backup đã kiểm và hostname HTTPS rõ ràng. Cập nhật DuckDNS sau duyệt. Kiểm tra ACME, OIDC redirect, audience, PKCE, RBAC và RLS trước khi duyệt thêm người dùng. [Low-memory guide](LOW_MEMORY_DEPLOYMENT_GUIDE.md) · [Release checklist](PRODUCTION_RELEASE_CHECKLIST.md)
3. Khi Stop, phí compute on-demand dừng. gp3, snapshots và Elastic IP còn cấp phát vẫn có thể tính phí. IPv4 cấp tự động được AWS giải phóng khi Stop, sau Start cần cập nhật DuckDNS nếu địa chỉ đổi. Khi exit, xác minh restore và giải phóng tài nguyên đã duyệt, sau đó đối chiếu Bills. [Stop/start EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/Stop_Start.html) · [EBS](https://aws.amazon.com/ebs/pricing/) · [IPv4](https://aws.amazon.com/vpc/pricing/) · [Cloud exit](CLOUD_EXIT_PLAN.md)

## Điều kiện trước Phase 7E

Giữ Phase 7E **BLOCKED**. Trước bước Launch, xác minh plan, quyền tài khoản, cung ứng theo AZ, credit và giá trên console của chủ dự án. Giá tính theo Singapore `ap-southeast-1`. Đề xuất Ubuntu 24.04 LTS x86_64, `t3.small`, gp3 30 GiB mã hóa, một IPv4 và CPU credit mode Standard. Kiểm tra root Delete on termination. Stop giữ EBS và có thể còn phí IP giữ lại. Terminate cần kiểm tra volume, Elastic IP và snapshot còn sót. Gói production tạo credentials, TLS và realm riêng. [Phiếu phê duyệt](AWS_PRE_DEPLOYMENT_APPROVAL.md) · [Định giá](MONTHLY_COST_ESTIMATION.md) · [Tài liệu EC2 Stop/Start](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/Stop_Start.html)
