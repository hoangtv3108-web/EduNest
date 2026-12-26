# Điều kiện phát hành EduNest

## EduNest Signature — Checklist Phase 4 và Phase 5

**PRODUCTION READY: YES.** EduNest Signature V17 đã phục vụ HTTPS công khai trên EC2 hiện có từ 25/12/2026 UTC. Safari trên thiết bị thật chưa được nghiệm thu cho bản Signature. [Mở EduNest](https://edunest-app.duckdns.org) · [Hậu kiểm công khai](../evidence/signature-phase5/public-smoke.txt)

- [x] Đọc EC2 qua SSM. AWS đang ở PostgreSQL 18.7 và Flyway V13. Khớp 13/13 checksum Flyway với lab. Có 100 hóa đơn, 16 bảng FORCE RLS và 0 FK chưa validate. EC2 có 2 vCPU, RAM khả dụng 459 MiB và 22.120 MiB đĩa trống tại lúc đo. Năm container hoạt động, 0 OOM, 0 restart. [Kiểm kê AWS](../backups/signature-phase4-aws-readonly.log)
- [x] Diễn tập V13 → V17 trên cùng image PostgreSQL và bản schema có checksum khớp AWS. Dùng 100 tenant, 10.000 học viên và 10.000 hóa đơn tổng hợp. Dấu vân tay toàn bộ các trường hóa đơn cũ giữ nguyên. Kiểm 5/5 bảng mới FORCE RLS. Đã phục hồi dump V13 sang database riêng với vân tay khớp. [Migration và rollback local](../backups/signature-phase4-local.log)
- [x] Kiểm giới hạn 2 vCPU chung và RAM theo Compose. Lượt thử 200 request có JWT, 5 worker, 0 lỗi. p95 học viên 140,15 ms, sổ học phí 167,50 ms, báo cáo 67,57 ms và tổng quan 171,45 ms. Sau đó cả năm thành phần đồng thời hoạt động trong lab. Docker báo khoảng 960 MiB RAM cộng dồn. Keycloak và Caddy trong lab phục vụ endpoint thử qua HTTP. Lượt tạo database Keycloak mới vượt thời gian chờ 55 giây, sau đó endpoint OIDC trả 200. Kết quả lab chưa đo CPU credits, RAM toàn máy hoặc tải ứng viên trực tiếp trên EC2. [Lượt tải](../backups/signature-phase4-cap.log)
- [x] Đóng gói hai image AMD64 local. JAR trong image Backend có SHA-256 khớp JAR dùng để diễn tập. [Thông tin ứng viên](../backups/signature-phase4-candidate.log)
- [x] Build hai ứng viên AMD64 `signature-phase4-sec1`. JAR Backend và 59 file tĩnh Frontend khớp bản đã kiểm thử. Đã ghim base image, cập nhật glibc và shadow-utils từ kho Ubuntu, bỏ Pebble khỏi filesystem chạy Java, cập nhật Nginx 1.31.11 và gói Alpine. SBOM xác nhận glibc `2.43-2ubuntu2.9`, shadow-utils `1:4.17.4-2ubuntu3.2`, zlib `1.4-r0`, BusyBox `1.37.0-r35`, OpenSSL `3.5.10-r0` và libxml2 `2.13.9-r5`. Layer gốc Temurin có thể vẫn chứa bản Pebble cũ, runtime không có đường dẫn thực thi đó. [Manifest](../evidence/signature-phase4-security/candidate-manifest.json) · [Ubuntu glibc](https://ubuntu.com/security/CVE-2026-136270) · [Ubuntu shadow-utils](https://ubuntu.com/security/CVE-2026-150246) · [Alpine zlib](https://security.alpinelinux.org/vuln/CVE-2026-4738)
- [x] Quét SBOM Syft 1.58.0 bằng Grype 0.122.1 với DB v6.1.11 build `2026-12-24T06:22:58Z`. Backend từ 5 Critical/13 High xuống 5 Critical/2 High, còn 319 Medium và 17 Low. Frontend từ 1 Critical/31 High xuống 0 Critical/0 High, không còn Medium hoặc Low trong lần quét này. Đây là số lượt khớp gói với advisory. Lượt quét trực tiếp Frontend cũng trả 0. [Backend scan](../evidence/signature-phase4-security/backend-grype.json) · [Frontend scan](../evidence/signature-phase4-security/frontend-grype.json) · [Đối chiếu 50 lượt khớp cũ](../evidence/signature-phase4-security/critical-high-advisories.csv) · [17 advisory theo Alpine secdb](../evidence/signature-phase4-security/alpine-secdb-crosscheck.txt)
- [x] Hoàn tất đánh giá kỹ thuật 6 advisory Spring còn lại ở mức Critical/High theo Grype. Hồ sơ OpenVEX gắn đúng digest Backend mới. Kiểm thử cấu hình Spring đạt 6/6 và kiểm 82 handler, đối chiếu trực tiếp JAR từ image. Hai finding MVC cũ được đánh giá lại cùng bốn finding còn lại. Spring chỉ cung cấp các bản vá cùng dòng qua Enterprise cho nhóm này. Chủ dự án đã duyệt VEX cho đúng digest Backend nêu dưới đây. Kết quả scanner gốc được lưu đầy đủ. [OpenVEX](../evidence/signature-phase4-security/backend.openvex.json) · [Bằng chứng Spring](../evidence/signature-phase4-security/spring-exposure.txt)
- [x] Kiểm thử tập trung trên đúng hai digest mới. Java chạy non-root, Spring health UP, API bắt buộc xác thực, Nginx phục vụ SPA và CSP, Actuator không xuất hiện qua Frontend, Chrome đăng nhập Keycloak local và đọc danh sách học viên cùng sổ 100 hóa đơn qua hai image mới. Cả hai container không OOM hoặc restart trong lượt thử. Kế thừa bằng chứng migration, rollback và tải của bản có cùng JAR và asset. [Smoke test](../evidence/signature-phase4-security/runtime-smoke.txt)
- [x] Chủ dự án duyệt sáu kết luận OpenVEX `NOT_AFFECTED` cho Backend `sha256:e95cdb14e65e777fc693cb0183c2b0543789409869ab361e3b2048a61372d82a` và phê duyệt Phase 5. Phạm vi triển khai là hai image AMD64 trong manifest. Việc nạp dữ liệu demo và bật gửi nhắc tự động nằm ngoài phạm vi. [Manifest](../evidence/signature-phase4-security/candidate-manifest.json)
- [x] Sao lưu PostgreSQL V13 và Keycloak trong cửa sổ dừng Caddy, Backend và Keycloak. Phục hồi hai dump và role trong container không có mạng, khớp 119 dấu vân tay bảng. Đã lưu bản CMS ngoài EC2 và đối chiếu SHA-256. Artifact sử dụng cho đợt chuyển V17 là `edunest-aws-20261225T011220Z-KryPugQZ.tar.cms`, SHA-256 `f8dd8c9365799478e5df415a0ccebb72633170bedf8a318bca50adf97b8a66d2`. Lượt này xác minh restore từ chính các dump trước khi đóng gói CMS, sau đó xác minh bản CMS khi tải về. [Nhật ký rollout](../evidence/signature-phase5/rollout.txt) · [Runbook backup](BACKUP_RECOVERY_GUIDE.md)
- [x] Nạp đúng hai image AMD64 qua SCP/SSM và kiểm lại OCI digest sau khi nạp. Migration Flyway V14–V17 chạy trên bản sao volume. Đối chiếu toàn bộ cột cũ ở 17 bảng và 100 hóa đơn, 5/5 bảng mới FORCE RLS, 0 FK chưa xác thực, và truy vấn sổ theo ngữ cảnh tenant. Không nạp fixture hoặc tạo giao dịch mẫu. [Đối chiếu image](../evidence/signature-phase5/image-transfer.txt) · [Nhật ký rollout](../evidence/signature-phase5/rollout.txt)
- [x] Smoke qua HTTPS trên EC2 xác nhận Keycloak PKCE, đăng xuất, RBAC, RLS, lịch học, hàng đợi học bù và sổ học phí. Kiểm dữ liệu production ở chế độ đọc. p95 API danh sách học viên **79,85 ms** trên 60 request, 5 worker qua HTTPS loopback EC2, 0 lỗi. Sau khi mở HTTPS công khai, năm container hoạt động, PostgreSQL healthy, 0 OOM, 0 restart, còn 550 MiB RAM khả dụng và 21.415 MiB đĩa trống. SMS, scheduler và dispatcher nhắc phí dạng tự động vẫn tắt. [Canary](../evidence/signature-phase5/canary-smoke.txt) · [Hậu kiểm công khai](../evidence/signature-phase5/public-smoke.txt)
- [x] Cổng canary lượt đầu không đạt do phép thử đăng nhập qua SSH port forwarding trả lỗi kết nối. Đã quay về V13, xác minh độc lập HTTPS và trạng thái V13, rồi thử lại qua HTTPS loopback ngay trên EC2 với backup mới. [Xác minh rollback](../evidence/signature-phase5/first-canary-recovery.txt)

### Điểm quyết định rollback

- Trước khi mở ghi, nếu phiên bản không đạt, dừng ứng viên và dùng lại bộ image/cấu hình cũ trên bản DB V13 đã phục hồi và đối chiếu. Không đổi tên hoặc xóa volume gốc trong lúc kiểm chứng.
- Sau khi đã ghi trên V17, đóng ghi và dispatch, chụp thêm backup rồi đối chiếu chứng từ theo ID, số dư, kỳ khóa và audit. Chỉ phục hồi V13 khi đã có phương án bảo toàn và xử lý các giao dịch mới được duyệt. Ưu tiên sửa tiến trên V17 nếu không thể đưa dữ liệu mới về V13 an toàn.

## Nghiệm thu triển khai HTTPS công khai của bản V13

**PRODUCTION READY: YES.** Tự đăng ký công khai đã được kiểm trên iPhone và đối chiếu thành công tại EC2. Gửi nhắc học phí trên dữ liệu vận hành vẫn cần đợt gửi được duyệt. Thu thập CH2 và thời gian điểm danh nằm trong hồ sơ thực nghiệm. [Runbook AWS](DEPLOYMENT_GUIDE.md)

| Yêu cầu CMP436 | Bằng chứng và phần còn thiếu |
| --- | --- |
| Must 1 · Đăng ký trung tâm, một realm, phân quyền và RLS | AWS đã kiểm PKCE, RBAC và chặn truy cập chéo. Tự đăng ký công khai dùng giới hạn tần suất Nginx. Sau ca iPhone, EC2 thấy danh tính mới đã xác minh, khớp quản trị viên và tenant mới, API đọc tenant trả 200. [SMTP vận hành](../evidence/phase8c/aws-keycloak-smtp-operational.txt) · [Mở đăng ký](../evidence/phase8c/aws-public-registration-20261217.txt) |
| Must 2 · Học viên, lịch lớp, điểm danh, học phí, nhập Excel | AWS đã kiểm tạo/đọc/sửa học viên, preview/import và biên nhận XLSX, lớp, ghi danh, lịch buổi, điểm danh đã lưu, tính học phí lặp và thanh toán. Lớp CMP436 cũ còn nguyên. [Nghiệp vụ AWS](../evidence/phase8c/aws-public-direct-business.txt) · [Ma trận](BUSINESS_TEST_MATRIX.md) |
| Must 3 · Nhắc tự động, báo cáo tháng và audit | AWS đạt báo cáo tháng và audit thanh toán. Backend cùng digest trên EC2 đã gửi một thư nhắc phí thử qua Gmail, ghi `SUBMITTED` và ghi audit. Scheduler vận hành chờ người nhận và dữ liệu đủ điều kiện. [Audit AWS](../evidence/phase8c/aws-public-direct-audit.txt) · [Kiểm thử Gmail](../evidence/phase8c/aws-owner-email-test.txt) · [Điều kiện bật gửi](../evidence/phase8c/aws-email-production-gates.txt) |
| CH1 · RLS so với lọc ứng dụng | Thí nghiệm đối chứng hai DB trên lab đã có. Phạm vi kết luận là các kịch bản đã đo. [Thí nghiệm](RLS_COMPARATIVE_EXPERIMENT.md) |
| NFR 1 · 0 ca lọt trên ≥20 ca chéo tenant | Kế thừa 21 ca lab. AWS xác minh role runtime, 16 bảng FORCE RLS, ba phép thử DB trên cùng lớp với tenant đúng/sai/thiếu, và HTTP đọc/ghi học viên, đọc lớp từ tenant khác. [Ma trận](TENANT_ISOLATION_TEST_MATRIX.md) · [Canary AWS](../evidence/phase8c/aws-public-v13-canary.txt) · [Nghiệp vụ AWS](../evidence/phase8c/aws-public-direct-business.txt) |
| NFR 2 · p95 API học viên ≤500 ms với dữ liệu 100 trung tâm | Trên EC2 2 GiB: p95 46,41 ms, 480 request, 0 lỗi, 5 worker trong 20,02 giây. Cùng Backend digest và PostgreSQL, database cô lập 100 tenant/10.000 học viên, 1 phiên tenant qua Docker bridge. Smoke riêng qua public HTTPS đo 265,0 ms, 20 mẫu với 1 tenant. [Benchmark EC2](../evidence/phase8c/aws-public-ec2-latency.txt) · [Smoke HTTPS](../evidence/phase8c/aws-public-direct-business.txt) |
| NFR 3 · Chạy lại job 2 lần, 0 tin nhắn trùng | AWS fixture cùng digest chạy ít nhất ba lượt scheduler. Một thư được Gmail chấp nhận, một lỗi SMTP 451 có kiểm soát ghi `UNKNOWN/TRANSPORT_UNCERTAIN`. Không tạo lượt gửi trùng hoặc SMS. Cả hai kết quả có audit. [Kiểm thử Gmail](../evidence/phase8c/aws-owner-email-test.txt) |
| NFR 4 · Audit đủ người, thời điểm, giá trị cũ/mới khi sửa/xóa học phí | AWS xác minh người thực hiện, vai trò, thời điểm có múi giờ, đối tượng và giá trị cũ/mới của một xác nhận thanh toán tổng hợp. Kế thừa ma trận nghiệp vụ cho các ca khác. [Audit AWS](../evidence/phase8c/aws-public-direct-audit.txt) · [Ma trận](BUSINESS_TEST_MATRIX.md) |

- [x] Overlay HTTPS local kiểm đủ 5 dịch vụ, chỉ Caddy có bind TCP, strict TLS, Keycloak discovery/login/PKCE, refresh, logout, CORS, JWT issuer/audience/role và API Spring có xác thực. Keycloak admin/master/health/metrics và Actuator bị chặn. [Smoke local](../evidence/phase8c/public-https-local.txt) · [Manifest](../evidence/phase8c/public-release-manifest.json)
- [x] HTTPS công khai trên AWS. Trình duyệt hiển thị trang tiếng Việt và chuyển sang Keycloak; thử trực tiếp từ Windows xác minh OIDC/PKCE, JWT, API và logout. Caddy chỉ publish TCP 443 IPv4 và các cổng nội bộ đã kiểm đều đóng. [TLS và cổng](../evidence/phase8c/aws-public-network-tls.txt) · [OIDC](../evidence/phase8c/aws-public-direct-oidc.txt)
- [x] Chủ dự án đã thay token DuckDNS bị lộ. Sau khi đổi, hai resolver công khai cho đúng A và không có AAAA hoặc TXT ACME có giá trị. [DNS](../evidence/phase8c/aws-public-dns-after-token-rotation.txt)
- [x] Chủ dự án chấp nhận hai VEX Spring theo digest và ghi nhận truststore Keycloak ngày 16/12/2026. [Hồ sơ bảo mật](PHASE_8_FINAL_SECURITY_ACCEPTANCE.md)
- [x] Đối chiếu OCI digest của 5 container, mount và truststore JVM mặc định của Keycloak trên canary EC2. [Trạng thái EC2](../evidence/phase8c/aws-public-canary-resources.txt)
- [x] Chủ dự án đã phê duyệt có điều kiện một lượt cập nhật AWS ngày 16/12/2026.
- [x] Tạo backup V12 mới và kiểm restore cô lập, khớp 119 bảng. [Bằng chứng AWS](../evidence/phase8c/aws-public-v12-backup-restore.txt)
- [x] Migration V13 trên bản sao volume EC2, 16 bảng FORCE RLS, 0 FK chưa validate, đối chiếu lớp CMP436. Giữ nguyên volume V12 gốc. [Canary](../evidence/phase8c/aws-public-v13-canary.txt)
- [x] TLS, PKCE, đọc bốn nhóm API và logout qua canary AWS dùng SSH. [Smoke canary](../evidence/phase8c/aws-public-canary-oidc.txt)
- [x] Gmail SMTP đã cấu hình và xác thực cho Backend. STARTTLS bắt buộc, hạn mức 1 lượt/tenant/ngày và 1 lượt/ngày toàn hệ thống, dispatcher, scheduler và SMS đều tắt. [Hậu kiểm](../evidence/phase8c/aws-email-runtime-postcheck.txt)
- [x] Kiểm chứng đường gửi, chống trùng, cách ly và audit trên EC2 bằng hóa đơn giả lập và hộp thư đã được duyệt. Số hóa đơn thật đang quá hạn không phải tiêu chí kỹ thuật. [Kiểm thử Gmail](../evidence/phase8c/aws-owner-email-test.txt)
- [x] SMTP Keycloak được bật theo phê duyệt cho xác minh và đặt lại mật khẩu tài khoản được cấp quyền. SMTP yêu cầu xác thực và STARTTLS. Giữ xác minh bắt buộc và chống brute force. [Hậu kiểm](../evidence/phase8c/aws-keycloak-smtp-operational.txt)
- [x] Caddy giới hạn đăng ký ở IP quản trị /32. Kiểm API đăng ký nhận 403 bên ngoài và nhận 400 với dữ liệu rỗng từ IP quản trị. Đăng nhập/đăng xuất bằng tài khoản CMP436 đã xác minh đạt sau cập nhật. [Caddy](../evidence/phase8c/aws-controlled-registration.txt) · [Đăng nhập](../evidence/phase8c/aws-keycloak-smtp-login.txt)

Khi bắt đầu một đợt nhắc phí, xác nhận tenant và người nhận được duyệt rồi áp bộ lọc hóa đơn đủ điều kiện. Scheduler và dispatcher hiện tắt theo phạm vi gửi được phép. [Điều kiện bật gửi](../evidence/phase8c/aws-mail-eligibility-final.txt)

### Khôi phục đăng ký công khai

- [x] AWS đã mở lại UI và API đăng ký qua HTTPS, giữ xác minh email và kiểm Caddy, Nginx, OIDC, API tenant. Chrome giả lập 320/375 px đã đạt. [Bằng chứng](../evidence/phase8c/aws-public-registration-20261217.txt)
- [x] Chủ dự án báo ca iPhone thành công. Đã đối chiếu POST 201, danh tính xác minh khớp tenant và quản trị, API đọc tenant 200. [Manifest Frontend và Caddy](../evidence/phase8c/aws-public-registration-manifest.json)

### Mẫu HTML nhắc học phí

- [x] Hồi quy cục bộ cho mẫu HTML và văn bản thuần. Backend đạt 18/18, frontend đạt 2/2. Gom nhiều kỳ chưa thanh toán cùng học viên, kiểm tiền/ngày Việt Nam và chống gửi trùng khi xử lý đồng thời. [Bằng chứng](../evidence/phase8c/html-reminder-regression.txt)
- [x] Đóng gói Linux/AMD64 và đối chiếu JAR từ image với RC2. Kiểm MVC đạt 3/3. Quét hai image theo cùng bộ dữ liệu Grype, kết quả theo gói khớp bản trước. [Manifest ứng viên](../evidence/phase8c/html-reminder-release-manifest.json) · [Kết quả kiểm thử](../evidence/phase8c/html-reminder-regression.txt)
- [ ] Gửi đúng một thư mẫu tổng hợp đến hộp thư đã duyệt và kiểm hiển thị Gmail máy tính, điện thoại. Đường truyền JSON đã sửa, lượt lỗi trước khi gửi được kiểm bằng marker trên EC2.
- [ ] Ghi nhận quyết định của chủ dự án đối với hai VEX Spring MVC theo digest Backend mới, sau đó cập nhật có rollback và lưu smoke test AWS.

### Số liệu thực nghiệm CMP436 cần thu thập

- **CH2.** Ghi tỷ lệ đóng đúng hạn và thời gian tổng hợp cuối tháng trước/sau. Mục tiêu là tăng ít nhất 15 điểm phần trăm và giảm ít nhất 50% thời gian.
- **NFR 5.** Ghi thời gian điểm danh của ít nhất 3 người dùng thật. Đối chiếu ngưỡng 120 giây theo từng lượt.

Hai mục trên thuộc hồ sơ thực nghiệm trong thời gian sử dụng và được theo dõi riêng với nghiệm thu kỹ thuật. [Biểu mẫu](CMP436_BIEU_MAU_THUC_NGHIEM.md)

[Lịch sử Cloudflare và WARP](../evidence/phase8c/gateway-policy-review-20261216.md) · [Bằng chứng chứng chỉ fixture](../evidence/phase8c/production-windows-tls-20261216.txt)

## Lịch sử chuẩn bị

Giữ **Blocked** cho quyền truy cập công khai đến khi các gate bắt buộc có bằng chứng trên đúng bản phát hành. Phase 6–7A cung cấp baseline lab. Phiên cập nhật này đối chiếu tài liệu và cấu hình, không tái chạy kiểm thử hay scan. [Phase 6](PHASE_6_REPORT.md) · [Phase 7A](PHASE_7A_REPORT.md)

## 7D · Trước khi cấp máy hoặc mở truy cập

- [ ] Với gói 2 GB, đính kèm bằng chứng full VM 7A.2. Soak 30 phút, queue và restore đã đạt trong phạm vi lab. Chốt giới hạn nhập Excel nhỏ và đánh giá lần p95 vượt ngưỡng sau import lớn trước khi xác nhận phạm vi phát hành. [Nghiệm thu full VM](FULL_VM_2GB_BENCHMARK.md)
- [ ] Xác minh tra biên nhận Excel sau timeout trên tenant đúng và tenant khác. Chốt ngưỡng lô pilot từ phép đo. Với EC2, ghi bằng chứng SKU Singapore, CPU credit mode, gp3, public IPv4, Security Group và chi phí khi Stop. [Excel](EXCEL_IMPORT_RELIABILITY_REPORT.md) · [EC2](AWS_EC2_DEPLOYMENT_GUIDE.md)

| Gate | Bằng chứng đã có | Cần hoàn tất |
|---|---|---|
| Maven và Keycloak advisories | Phase 4 ghi các tọa độ còn advisory gồm jackson-core, jackson-databind, commons-lang3, log4j-api và Keycloak 24.0.5. JAR Phase 6 ghi Jackson 2.21.4, Commons Lang 3.17.0, Log4j API 2.24.3 | **OPEN**. Đối chiếu phiên bản runtime và nhật ký nhà cung cấp, phân loại ảnh hưởng. Vá hoặc xác minh biện pháp giảm thiểu trước khi phê duyệt. Block với Critical/High áp dụng chưa xử lý hoặc các finding chưa đánh giá ảnh hưởng. [OSV](https://osv.dev/) · [Keycloak advisories](https://github.com/keycloak/keycloak/security/advisories) · [Kiểm toán Phase 4](SECURITY_AUDIT_REPORT.md) |
| Docker image security | Hai Dockerfile đã build và smoke trong Phase 6, backend Phase 7A đã build sau V9 | **Not Verified cho bản deploy**. Ghi revision, platform, digest từng image và image nền, SBOM, ngày DB scanner và kết quả. Dùng đúng các digest đã duyệt, lặp lại scan/gate bị ảnh hưởng khi thay phiên bản |
| JWT và Keycloak theme | Realm mẫu có audience mapper và theme. Chrome đã đăng nhập trong lab | **Not Verified trên realm đích**. Kiểm tra mapper `edunest-api` ở access token, issuer, PKCE S256, role, redirect/logout/web origin và theme. Đối chiếu riêng realm có sẵn sau restore hoặc nâng phiên bản |
| RLS và DB role | Lab chứng minh context, khóa ngoại cùng tenant và runtime không có bypass RLS. Restore V9 đã kiểm tra lại | **Not Verified trên đích**. Kiểm tra owner Flyway riêng với runtime `edunest_app`, `NOSUPERUSER`/`NOBYPASSRLS`, FORCE RLS và quyền tối thiểu. Bộ đếm quota V9 chỉ có ngày/số lượng, giữ hạn chế quyền xóa và không chứa dữ liệu tenant |
| Migration và rollback | Khôi phục 9 migration Flyway trong lab | **OPEN** với dữ liệu đích. Backup app/Keycloak/roles trước thay đổi, thử migration và restore trên bản sao. Kiểm tra Flyway checksums và lịch sử. Không validate FK lịch sử khi chưa đối soát và không chạy repair theo mặc định |
| Secrets và dữ liệu | Mẫu cấu hình tách cờ gửi thật và credential | **Not Verified trên đích**. Kiểm tra quyền file/network, bí mật duy nhất, không lộ qua Git history, CI, command output hay access log. Chốt chủ thể được phép, retention và dữ liệu tổng hợp cho demo |
| Hồi quy | 74 backend, 44 frontend ở Phase 7A, 21 kiểm tra tenant trên Chrome ở Phase 6 | Chốt baseline và chạy lại luồng chịu tác động nếu đổi image, chính sách mạng, realm, migration hoặc ứng dụng. Bảo toàn quy tắc học phí hiện hữu |

## 7F–7J · Canary và nghiệm thu

- [ ] Caddy cấp được chứng chỉ hợp lệ cho cả hai hostname, HTTPS redirect đúng, chain/SAN/issuer/expiry đúng và volume Caddy tồn tại qua restart. Phase 6 chỉ xác nhận TLS với CA nội bộ. TLS Internet **Not Verified**.
- [ ] Từ mạng ngoài, kiểm tra 5432, 8080, 8081, Keycloak admin, master realm và Actuator nhạy cảm đều được giới hạn như thiết kế. Audit, Nginx và Caddy giữ được khả năng truy vết mà không chứa token/query callback hoặc dữ liệu liên hệ.
- [ ] Kiểm tra đăng nhập, logout, role teacher/admin/parent và các ca truy cập tenant trong canary. Kiểm tra 401/403 theo hợp đồng, không lộ dữ liệu người khác. Xác minh smoke đọc/ghi được duyệt với dữ liệu tổng hợp, tổng hợp học phí và audit.
- [ ] Kiểm tra cấu hình 7G và 7I. Nếu chưa được duyệt, SMS, scheduler, notification và fallback đều tắt. Nếu chỉ duyệt Gmail, SMS thật vẫn tắt. Không chuyển trạng thái giả thành delivery thật.
- [ ] 7H có bộ crypt đã xác minh checksum, restore thực tế, bản sao độc lập và người giữ khóa. Đối chiếu app/Keycloak/roles/grants/Flyway/RLS/queue; khóa gửi thật trong restore trước khi đối soát. Kết quả lab chưa xác minh Google Drive thật.
- [ ] Gắn bằng chứng 7B, phê duyệt riêng 7E/7F, lịch demo, phương án đóng truy cập, người trực và [kế hoạch rút khỏi cloud](CLOUD_EXIT_PLAN.md). Chỉ mở diện truy cập đã duyệt khi người chịu trách nhiệm ký chấp nhận các gate phù hợp.

Với từng gate, ghi thời gian UTC, revision hoặc digest, môi trường, người kiểm và một trạng thái `PASS`, `FAIL`, `Blocked` hoặc `Not Verified`. Các mục Phase 6 về WCAG đầy đủ và phép điểm danh với người thật vẫn mở theo phạm vi nghiệm thu học thuật.

## Gate pre-cloud 7D

- [ ] Đóng High/Critical trên các digest thực tế, kiểm lại TLS public, quyền và chính sách log/health.
- [ ] Xử lý dư địa p95 của workload ghi và xác định luồng cập nhật học viên cần kiểm.
- [ ] Đối soát dữ liệu triển khai thực và xác minh validation FK trước khi dùng dữ liệu thật.
- [ ] Xác minh nguồn credentials, rollback, backup mới và restore độc lập theo [gate 7D](PHASE_7D_SECURITY_RELEASE_REPORT.md).
- [ ] Hoàn tất [phiếu duyệt AWS](AWS_PRE_DEPLOYMENT_APPROVAL.md). Phase 7E **BLOCKED** cho đến khi chủ dự án phê duyệt riêng.

## Cập nhật remediation 7D

V10–V12, ACL runtime và backup/restore đã đạt trên VM lab. Giữ các ô production chưa tick cho đến khi đủ digest, không còn High/Critical mở, Keycloak upgrade/rollback, auth domain và hai lượt mixed. [Nghiệm thu](FINAL_RELEASE_ACCEPTANCE_REPORT.md) · [Hướng dẫn bàn giao](HANDOVER_WITHOUT_CODEX.md)
