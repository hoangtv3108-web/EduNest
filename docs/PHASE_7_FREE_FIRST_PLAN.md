# Phase 7 Free-First cho EduNest

Kế hoạch này thay thế đề xuất triển khai Phase 7 trước đây. Mục tiêu là một bản demo qua Internet cho đồ án với **chi tiền mặt mục tiêu 0 VNĐ**, có điều kiện theo tài khoản, quota và hóa đơn. Phase 7A đã hoàn thành. Báo cáo và bằng chứng Phase 7A vẫn là hồ sơ lịch sử. [Phase 7A](PHASE_7A_REPORT.md)

## Kiến trúc và chi phí

Giữ React, Spring Boot, PostgreSQL với FORCE RLS, Keycloak, Docker Compose, Nginx và Caddy trên một máy. Ưu tiên đánh giá **EC2 t3.small 2 GiB cùng gp3 ở Singapore**. Lightsail 2 GB là phương án thay thế nếu tài khoản hỗ trợ và tổng chi phí thấp hơn. 7E chờ đóng gate 7D, kiểm tra quyền theo đúng SKU, xác minh credit và phê duyệt của chủ dự án. [Phase 7A.2](PHASE_7A2_REPORT.md) · [EC2 guide](AWS_EC2_DEPLOYMENT_GUIDE.md) · [Dự toán](MONTHLY_COST_ESTIMATION.md)

| Phân loại | Áp dụng cho EduNest | Điều kiện còn mở |
|---|---|---|
| Truly Free | DuckDNS và chứng chỉ Let's Encrypt theo điều kiện dịch vụ. Actuator hiện hữu và quan sát cục bộ | Khả dụng của hai hostname, DNS, ACME và máy chủ chưa xác minh |
| Miễn phí trong hạn mức | ID.VN nếu đủ điều kiện, Gmail và Drive cá nhân, GitHub Free và Actions theo quyền và quota | Xác minh hồ sơ, ngày hết ưu đãi, điều kiện lưu dữ liệu, quota lưu trữ, phút runner, artifact/cache và kiểm soát overage |
| Credit-funded | Một EC2 t3.small hoặc Lightsail 2 GB tại Singapore nếu đủ điều kiện | Kiểm tra eligibility của đúng SKU, số dư, thời hạn và các khoản compute, disk, IP, CPU credit, thuế còn ngoài phạm vi credit |
| Free Trial | Twilio Trial hoặc sandbox phù hợp | Trial hiện hành giới hạn quốc gia, người nhận và nội dung. Khả năng dùng Brandname và mẫu nhắc phí EduNest chưa xác minh |
| Paid | Giá niêm yết Lightsail sau khi hết hoặc thiếu credit, phí vượt hạn mức, domain/SSL trả phí, dịch vụ bổ sung và SMS trả phí | Ngoài phạm vi Free-First. Snapshot AWS là tùy chọn và mặc định bỏ khỏi phương án |
| Blocked | Tạo tài nguyên, đăng ký/cập nhật DNS, mở Internet, gửi thử thật, upload thật và xóa tài nguyên | Chờ phê duyệt từng thao tác. Phiên hiện tại chỉ cập nhật tài liệu |
| Not Verified | Account/plan/credits, hóa đơn thực tế, TLS công cộng, quota dịch vụ và SMS Delivery | Ghi bằng chứng khi chủ dự án hoàn thành đúng gate |

App giữ **SMS-First và Email Fallback**, giữ Twilio adapter và trạng thái tắt các kênh thật. Zalo ZNS tiếp tục nằm ngoài phạm vi. Môi trường riêng có thể dùng test transport với nhãn TEST. Biên nhận console, trạng thái accepted và trạng thái mô phỏng không được ghi nhận là phát SMS thực tế. Thử thật cần trial tương thích, người nhận đã xác minh, quyền xử lý dữ liệu và phê duyệt. Nếu Trial chỉ cho template có sẵn và không hỗ trợ Brandname/mẫu của adapter, giữ SMS thật tắt. Một thử nghiệm template của nhà cung cấp chỉ có giá trị cho trial đó. [Twilio Trial](https://www.twilio.com/docs/usage/trials) · [SMS](SMS_PROVIDER_COMPARISON.md) · [Gmail](GMAIL_SMTP_SETUP.md)

## Roadmap và điều kiện chuyển bước

| Phase | Chủ dự án cần có | Kết quả hoặc điều kiện duyệt bước sau |
|---|---|---|
| 7A · Cost Optimization & Preparation | Hồ sơ Phase 7A | **COMPLETED**. 74 backend và 44 frontend tests đạt. Giới hạn năm container 2.892 MiB, Student List API p95 45,42 ms trong lab. Gmail STARTTLS và quota đã triển khai. Rclone Crypt và restore cô lập PostgreSQL, Keycloak, roles, grants và 9 Flyway migrations đã kiểm thử |
| 7A.1 · Low-memory pilot | Profile 2 GB, dữ liệu tổng hợp, tải hai trung tâm | **PASS ở lớp container**. [Báo cáo benchmark](LOW_MEMORY_BENCHMARK_REPORT.md) |
| 7A.2 · Full VM 2 GB | VM QEMU hiện hữu cấu hình 2.048 MiB và 2 vCPU, soak đa vai trò, Excel và queue | **PASS trong tải đọc pilot đã đo và lô 250 dòng**. Tệp 9.900 dòng vượt thời gian chờ dù tra được biên nhận sau commit. Release 7D thực thi ngưỡng pilot ở backend. [Báo cáo](PHASE_7A2_REPORT.md) |
| 7B · AWS Account & Billing Safety | Quyền xem billing trên account hiện hữu | Ghi plan, loại/số dư credit áp dụng theo EC2 hoặc Lightsail Singapore, ngày hết hạn, estimated gross/net, thuế, inventory, người theo dõi và mốc exit |
| 7C · Free Domain & DNS Setup | Quyền quản lý hai hostname, xác minh chi phí và hạn duy trì | Chọn DuckDNS hoặc ID.VN. Giữ việc trỏ IP thật cho sau khi có máy được duyệt |
| 7D · Local Release Readiness | Phiên bản phát hành xác định được, hồ sơ scan/mitigation, bí mật và dữ liệu demo | **BLOCKED**. Xem kết quả tải ghi, remediation, digest, backup và rollback. [Release gate](PHASE_7D_SECURITY_RELEASE_REPORT.md) |
| 7E · AWS Server Provisioning | 7A.2, 7B và 7D đạt cho phương án 2 GB, phê duyệt account, Region, SKU, giới hạn và cửa sổ chạy | Một máy được duyệt, firewall IPv4/IPv6 mặc định chặn, SSH giới hạn nguồn. Đối chiếu tài nguyên và Billing trước khi mở thêm |
| 7F · EduNest Web Deployment & HTTPS | Máy 7E, hostname 7C, image 7D và phê duyệt cập nhật DNS/TLS | ACME và canary kiểm soát, chưa mở dashboard đại trà. Xác minh TLS, realm, app và rollback |
| 7G · Free Gmail SMTP Integration | Mailbox/alias, quota, người nhận thử và App Password hoặc OAuth được duyệt | Gửi thử đúng một phạm vi đã duyệt, đối chiếu chứng cứ nhận. Chưa đạt thì giữ ứng dụng ở chế độ không gửi và dùng tài khoản demo đã cấp |
| 7H · Free Google Drive Off-host Backup | Quyền lưu trữ, quota OAuth và khóa crypt, bản sao độc lập trên thiết bị chủ dự án | Dùng backup Phase 7A, mã hóa trước upload. Checksum, restore vào đích riêng và kiểm tra DB/Keycloak/RLS/queue. Không mở dùng dữ liệu thật khi chưa đạt |
| 7I · Free SMS Trial & Validation | Trial/sandbox phù hợp, số thử đã xác minh, nội dung và ngân sách tiền mặt 0 được duyệt | Tách receipt của thử nghiệm thật khỏi test transport. Ghi **Not Verified** khi chưa có bằng chứng SMS Delivery |
| 7J · Security & Deployment Acceptance | 7D, 7F, 7H đạt. 7G/7I đạt nếu bật, hoặc trạng thái tắt có bằng chứng | Ký duyệt mở Internet cho hội đồng trong thời hạn quy định sau kiểm tra TLS, auth và cách ly |
| 7K · Cost Review & Cloud Exit Plan | Credit, Bills, lịch bảo vệ, backup đã xác minh và người thực hiện | Đối chiếu hóa đơn, ngừng trước mốc hết điều kiện, dọn tài nguyên đã duyệt và kiểm tra phần phí còn lại |

Plan Free và việc còn credit là hai điều kiện cần đối chiếu riêng. Tránh các thao tác có thể tự nâng Free Plan, như tham gia AWS Organizations hoặc bật AWS Control Tower. Nếu console yêu cầu nâng plan hoặc không chứng minh được credit hiện có bao phủ gói, giữ 7E **Blocked** và chuẩn bị demo cục bộ. AWS Budgets là công cụ theo dõi có độ trễ. Phạm vi triển khai loại trừ Terraform Apply, RDS, NAT Gateway, Load Balancer, snapshot tự động, domain hoặc SSL trả phí, Google Workspace/One, SMS credits, Brandname trả phí và GitHub Actions paid usage. [AWS account plans](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) · [Điều khoản credits](https://aws.amazon.com/awscredits/) · [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

## Checklist Phase 7B cho chủ dự án

- [ ] Ghi account đã che ID, ngày tạo, Free/Paid hiện hữu hoặc trạng thái chương trình cũ và ngày kết thúc plan. Đối chiếu Free Plan và mốc 30/04/2027 do chủ dự án cung cấp. Dùng tài khoản có MFA và quyền billing phù hợp.
- [ ] Mở Billing → Credits. Ghi mã chương trình, USD còn, ngày hết hạn, danh mục charge được áp dụng, cách account hưởng credit nếu dùng billing chung và số khả dụng sau các cam kết khác. Không chia sẻ token, mã coupon quy đổi hoặc thông tin thanh toán.
- [ ] Xem cấu hình EC2 t3.small Ubuntu amd64, gp3 30 GiB, public IPv4 và Standard tại Singapore. So sánh Lightsail 2 GB khi đủ điều kiện. Ghi giá, quota, eligibility/credit và mọi yêu cầu đổi plan. Dừng trước nút Create/Launch.
- [ ] Đối chiếu Bills, pending usage, forecast, thuế, tài nguyên tất cả Region và dịch vụ toàn cầu. Ghi chênh lệch gross/net và phần chưa được credit bao phủ.
- [ ] Chốt người theo dõi, ngưỡng actual 50/80/100%, thông báo forecast, nhắc mốc backup/exit. Cấu hình Budget là thao tác riêng của chủ dự án sau khi kiểm tra phạm vi, giá và quyền. Budget không phải hard cap.
- [ ] Chốt thời hạn demo và dự phòng credit đủ đến khi xuất bản sao, kiểm chứng restore và dọn máy. Ghi quyết định 7B `PASS`, `Blocked` hoặc `Not Verified` cùng bằng chứng đã che thông tin.

[Triển khai](DEPLOYMENT_GUIDE.md) · [Release checklist](PRODUCTION_RELEASE_CHECKLIST.md) · [Kế hoạch rút khỏi cloud](CLOUD_EXIT_PLAN.md)

## Trạng thái chuyển sang cloud sau gate 7D

7A.2 PASS trong phạm vi tải đọc hai trung tâm tổng hợp và Excel 250 dòng. 7D là gate cho release và bảo mật độc lập. 7E **BLOCKED** tới khi các mục FAIL/BLOCKED được xử lý, quyền và credit của tài khoản xác minh được, và chủ dự án phê duyệt. Không có tài nguyên hoặc thay đổi AWS trong lượt 7D. [Gate 7D](PHASE_7D_SECURITY_RELEASE_REPORT.md) · [Phiếu phê duyệt AWS](AWS_PRE_DEPLOYMENT_APPROVAL.md)
