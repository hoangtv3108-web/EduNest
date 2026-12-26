# Dự toán chi phí triển khai EduNest

## Quyết định Free-First hiện hành

### EC2 t3.small Singapore

Dự toán trước thuế cho Linux On-Demand ở Singapore dùng 730 giờ/tháng. Compute `0,0264 × 730 = 19,27 USD`, EBS gp3 30 GiB `0,096 × 30 = 2,88 USD`, một IPv4 công khai `0,005 × 730 = 3,65 USD`. Tổng **25,80 USD/tháng** hoặc **309,62 USD** cho 12 kỳ cùng giả định, chưa gồm egress vượt quota, snapshots, thuế hay CPU surplus. Xác minh từng giá theo console trước khi duyệt. Lightsail 2 GB niêm yết **12 USD/tháng**, còn quyền tạo và điều khoản credit là điều kiện riêng. [Giá EC2 Singapore](https://cloud.cloudquell.com/aws/ec2/t3.small/ap-southeast-1/) · [Giá gp3 Singapore](https://aws-pricing.com/ap-southeast-1.html) · [IPv4 AWS](https://aws.amazon.com/vpc/pricing/) · [Lightsail](https://aws.amazon.com/lightsail/pricing/)

Nếu Stop cả kỳ, compute On-Demand dừng, gp3 còn giữ ước tính **2,88 USD/tháng**. Public IPv4 tự cấp được giải phóng khi Stop. Elastic IP giữ lại có thể thêm **3,65 USD/tháng**, kể cả lúc idle. Kiểm tra EBS, IP và snapshot sau khi kết thúc. Tiền mặt thực tế cần đối chiếu Bills, khả năng áp dụng credit và thuế. [AWS Stop/start](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/Stop_Start.html)

Đo VM 2 GiB và gate 7D phát sinh **0 VNĐ phí dịch vụ**. Phase 7E giữ **BLOCKED** đến khi đóng release gate, xác minh đúng SKU trong tài khoản thực và có quyết định phê duyệt. Số dư và thời hạn bên dưới lấy từ chủ dự án. [Biên bản 7A.2](PHASE_7A2_REPORT.md) · [Phiếu duyệt](AWS_PRE_DEPLOYMENT_APPROVAL.md)

Mục tiêu **0 VNĐ tiền mặt** phụ thuộc điều kiện tài khoản, hạn mức, credit thực áp dụng và hóa đơn. Chủ dự án báo AWS Free Plan còn **100,87 USD credit**, hết hạn **30/04/2027**, Budget **30 USD/tháng**, cảnh báo 50%, 80%, 100% và loại credit khỏi phép tính Budget. Chủ dự án báo EC2 Sydney cũ và EBS đã được xóa. Phase 7A.1 chưa truy cập account để xác minh độc lập. 7B kiểm tra đúng SKU 2 GB tại Singapore, quyền tạo theo plan, mọi khoản phát sinh và credit đủ bao phủ cả demo, restore và dọn tài nguyên. Budget theo dõi chi phí và có độ trễ. [Giá Lightsail](https://aws.amazon.com/lightsail/pricing/) · [Điều khoản AWS Credits](https://aws.amazon.com/awscredits/) · [Phase 7B](PHASE_7_FREE_FIRST_PLAN.md#checklist-phase-7b-cho-chủ-dự-án)

| Khoản | Phân loại hiện hành | Đưa vào quyết định |
|---|---|---|
| Lightsail 2 GB dual-stack | Credit-funded nếu đủ điều kiện, nếu không là Paid | **12 USD/tháng**, 144 USD/năm niêm yết trước thuế. Gói hiển thị 2 vCPU, 60 GB SSD, 3 TB transfer. [Thông số gói](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html) · [Hạn mức theo Region](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-faq-data-transfer-allowance.html) |
| Lightsail 4 GB IPv4 | Phương án dự phòng có điều kiện | **24 USD/tháng**, 288 USD/năm niêm yết trước thuế. Theo chủ dự án, yêu cầu tạo gói trước đã bị từ chối |
| DuckDNS và Let's Encrypt | Truly Free trong phạm vi sử dụng dịch vụ | 0 tiền mua tên hoặc chứng chỉ khi chọn đúng phương án. Tên và khả năng cấp cert chưa xác minh |
| ID.VN, Gmail, Google Drive, GitHub Actions | Miễn phí có điều kiện hoặc quota | Kiểm tra phí gia hạn/nhà đăng ký, quota và cài đặt không sử dụng trả phí |
| Twilio trial/sandbox | Free Trial | Không giả định kết quả giao thực tế hoặc khả năng dùng Brandname. SMS thật giữ tắt cho đến khi duyệt |
| Snapshot AWS, S3, VPS bổ sung và dịch vụ trả phí | Paid nếu tạo hoặc dùng | Bỏ khỏi phương án chuẩn. Snapshot chỉ xem xét sau phê duyệt nếu backup/restore thay thế chưa phù hợp |

Gói 2 GB giảm **12 USD/tháng** giá niêm yết. Ví dụ bốn tháng đủ kỳ ở cùng giá tốn **48 USD** so với **96 USD** trước thuế. Đây là phép tính giá gói. Lịch sử dụng thực tế bị giới hạn bởi mốc hết plan, hết credit áp dụng, điều kiện trial và lịch dọn. Tính tiền mặt từ chi phí theo giờ/kỳ cộng phụ phí và thuế, trừ credit thực ghi nhận và ưu đãi áp dụng. Giữ DuckDNS, TLS và Gmail/Drive trong hạn mức. SMS Trial/Sandbox chỉ dùng khi đủ điều kiện miễn phí. Snapshot dưới đây là bảng lịch sử và chỉ xem xét riêng sau phê duyệt. [Kế hoạch rút khỏi cloud](CLOUD_EXIT_PLAN.md)

## Bảng giá tham chiếu Phase 7A

Đối chiếu ngày 07/12/2026. Khu vực Singapore, Linux theo giá niêm yết USD, giả định EC2 chạy 730 giờ/tháng và 12 tháng cùng cấu hình. Mô hình chưa trừ credits hoặc ưu đãi mở tài khoản. Không gồm domain, SMS, thuế, hỗ trợ trả phí và các khoản ngoài bảng.

| Đăng ký | DAU giả định | Đồng thời giả định | Ổ cần | Snapshot billable dự trữ | Egress/tháng |
|---:|---:|---:|---:|---:|---:|
| 100 | 30 | 3 | 40 GB | 5 GB | 5 GB |
| 1.000 | 300 | 30 | 60 GB | 10 GB | 30 GB |
| 10.000 | 3.000 | 300 | 100 GB | 20 GB | 80 GB |

Tỷ lệ hoạt động dựa trên giả định Phase 6. Dung lượng là ngân sách cho hệ điều hành, image và tăng trưởng dữ liệu. Bài thử ngắn một tenant xác thực đạt khoảng 23,46 request/giây. Chưa đủ bằng chứng chọn máy cho 30 hoặc 300 người đồng thời.

| Người dùng | Gói | Máy/tháng | Ổ ngoài gói | IPv4 ngoài gói | Snapshot | Băng thông và giám sát | Tổng tháng | Tổng năm |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 100 | Lightsail 4 GB | 24,00 | 0 | 0 | 0,25 | 0 | **24,25** | **291,00** |
| 100 | Lightsail 8 GB | 44,00 | 0 | 0 | 0,25 | 0 | 44,25 | 531,00 |
| 100 | EC2 t3a.medium | 34,46 | 3,84 | 3,65 | 0,25 | 0 | 42,20 | 506,35 |
| 100 | EC2 t4g.medium | 30,95 | 3,84 | 3,65 | 0,25 | 0 | 38,69 | 464,30 |
| 1.000 | Lightsail 4 GB | 24,00 | 0 | 0 | 0,50 | 0 | 24,50 | 294,00 |
| 1.000 | Lightsail 8 GB | 44,00 | 0 | 0 | 0,50 | 0 | 44,50 | 534,00 |
| 1.000 | EC2 t3a.medium | 34,46 | 5,76 | 3,65 | 0,50 | 0 | 44,37 | 532,39 |
| 1.000 | EC2 t4g.medium | 30,95 | 5,76 | 3,65 | 0,50 | 0 | 40,86 | 490,34 |
| 10.000 | Lightsail 4 GB + 20 GB | 24,00 | 2,00 | 0 | 1,00 | 0 | 27,00 | 324,00 |
| 10.000 | Lightsail 8 GB | 44,00 | 0 | 0 | 1,00 | 0 | 45,00 | 540,00 |
| 10.000 | EC2 t3a.large | 68,91 | 9,60 | 3,65 | 1,00 | 0 | 83,16 | 997,94 |
| 10.000 | EC2 t4g.large | 61,90 | 9,60 | 3,65 | 1,00 | 0 | 76,15 | 913,85 |

Lightsail gồm IPv4 gắn với máy, 80/160 GB SSD, 4/5 TB transfer và giám sát cơ bản. Singapore tính egress vượt gói 0,12 USD/GB. Snapshot Lightsail tính 0,05 USD/GB-tháng. Báo giá EBS Singapore 0,096 USD/GB-tháng cho gp3 và 0,05 USD/GB-tháng cho snapshot Standard. IPv4 EC2 0,005 USD/giờ. Egress EC2 giả định còn đủ quota miễn phí dùng chung 100 GB/tháng. Giám sát giả định dùng khả năng cơ bản và log cục bộ. [Lightsail](https://aws.amazon.com/lightsail/pricing/) · [Egress Lightsail](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-faq-data-transfer-allowance.html) · [EC2 Singapore](https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ec2/USD/current/ec2-ondemand-without-sec-sel/Asia%20Pacific%20%28Singapore%29/Linux/index.json) · [EBS](https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ec2/USD/current/ebs.json) · [IPv4](https://aws.amazon.com/vpc/pricing/) · [EC2 transfer](https://aws.amazon.com/ec2/pricing/on-demand/) · [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/)

Ổ bổ sung Lightsail giá 0,10 USD/GB-tháng. Phương án 20 GB bổ sung giải quyết giả định dung lượng. Sức chứa của gói 4 GB ở 10.000 người đăng ký vẫn chưa được xác nhận. Đối với tài khoản Việt Nam thuộc diện AWS thu VAT 10%, ví dụ dòng 24,25 USD thành khoảng **26,68 USD/tháng** và **320,10 USD/năm**. Xác minh đối tượng chịu thuế, hóa đơn và tình trạng B2B/B2C trên tài khoản. [AWS Tax Help Việt Nam](https://aws.amazon.com/tax-help/vietnam/) · [AWS VAT APAC](https://aws.amazon.com/jp/tax-help/apac-vat-rates/)

- **Bắt buộc khi duyệt cloud pilot** gồm máy chạy và dung lượng/IPv4 theo gói. Dùng miền hiện có nếu đã được cấp. Mua hoặc gia hạn miền chỉ khi cần và được duyệt. Giá đăng ký và gia hạn phụ thuộc hậu tố và nhà đăng ký.
- **Có thể miễn phí trong điều kiện phù hợp** gồm TLS qua Let's Encrypt, Gmail cá nhân, phần dung lượng Drive còn trống, và monitoring mặc định/cục bộ. Credits và Free Plan cần kiểm tra riêng.
- **Một lần** có thể gồm phí đăng ký domain, khai báo Brandname và công tích hợp. Nạp trước SMS là dòng tiền cam kết và đối chiếu với phí theo hợp đồng.
- **Theo tháng/năm** gồm phí cloud trong bảng cộng phí SMS theo segment, duy trì Brandname, phí domain khi đến kỳ, VAT và các tùy chọn được duyệt. Nhân 12 cho phần định kỳ theo tháng và cộng phí năm/một lần tương ứng.
- **Nguy cơ phát sinh** gồm IPv4 rời, snapshot và volume còn tồn tại, overage, CPU credits Unlimited, CloudWatch Logs/metrics nâng cao, thuế, ngoại tệ, lưu lượng kéo image/restore và phí SMS thất bại hoặc nhiều segment.

Chạy `python infra/deployment/estimate.py` để tính lại CSV offline, dùng `--vat 10` nếu phù hợp. Khi quota EC2 còn thấp hơn mô hình, truyền quota còn lại và đơn giá egress khu vực đã xác minh. [Kết quả tính](../evidence/phase7a/cost-estimates.csv)

## Catalog AWS Singapore tại gate 7D

Catalog AWS ngày 07/12/2026 xác minh SKU Linux Shared On-Demand `XRPWTR8AKRN468DK` 0,0264 USD/giờ, gp3 `X8SY8CJFS8WV7VQN` 0,096 USD/GiB-tháng và snapshot Standard `5JKF9WXGUTYXYKXH` 0,05 USD/GB dữ liệu snapshot-tháng. Một IPv4 có giá niêm yết 0,005 USD/giờ cho cả in-use và idle. Mẫu tính 730 giờ, 30 GiB, một IPv4, Standard và không snapshot là **25,802 USD/tháng gross**. Nếu toàn bộ mức này tiêu credit, 100,87 USD chủ dự án từng báo tương đương **3,91 tháng**, dưới giới hạn ngày Free Plan/khoản credit còn hiệu lực. Nếu console xác nhận IPv4 có trợ cấp trọn kỳ, kịch bản minh họa là 22,152 USD/tháng và 4,55 tháng theo cùng số dư. Số dư, ngày 30/04/2027, quyền tạo và mức bao phủ từng khoản **NOT VERIFIED**. [Catalog Singapore](../evidence/phase7d-pre-cloud/aws-singapore-price-catalog-extract.json) · [Giá VPC](https://aws.amazon.com/vpc/pricing/) · [Điều kiện Free Plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)

AWS gộp 100 GB egress Internet miễn phí mỗi tháng cho dịch vụ và Region đủ điều kiện. Catalog AWSDataTransfer xác nhận 0,12 USD/GB ở bậc đầu Singapore sau hạn mức. Egress liên vùng, liên AZ và VAT cần dự toán riêng nếu dùng. Snapshot Standard tăng theo block thực lưu. Với 10 GB dữ liệu snapshot, dự trù thêm 0,50 USD/tháng. T3.small có 2 vCPU, baseline 20% mỗi vCPU, tích 24 CPU credit/giờ. Standard giới hạn burst khi hết credit. Unlimited có thể thêm 0,05 USD/vCPU-giờ Linux. Kiểm tra mode vì mặc định họ T3 có thể là Unlimited. [Catalog data transfer Singapore](../evidence/phase7d-pre-cloud/aws-singapore-transfer-catalog-extract.json) · [EC2 Data Transfer và Unlimited](https://aws.amazon.com/ec2/pricing/on-demand/) · [CPU credit baseline](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-credits-baseline-concepts.html) · [Giá EBS](https://aws.amazon.com/ebs/pricing/)

Guest ghi nhận root dùng khoảng 9,18 GiB, trong đó Docker image cache báo 2,776 GB theo đơn vị của Docker, gồm cả image rollback. Phương án 30 GiB dành chỗ cho OS, image, rollback, database, log và vùng đệm backup. Theo dõi tăng trưởng, dung lượng khi tạo snapshot và giới hạn log trong pilot. Chi phí dịch vụ phát sinh ở gate 7D **0 VNĐ**.
