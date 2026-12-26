# EduNest Phase 7D — gate phát hành trước cloud

**7D BLOCKED. AWS EC2 Phase 7E BLOCKED.** Phép đo ghi trên 2 GiB đã có cửa sổ Student List p95 vượt ngưỡng 500 ms. Các phát hiện High/Critical trên release cần bản vá hoặc đánh giá đầy đủ trước khi duyệt. Chi phí dịch vụ trong đợt kiểm thử **0 VNĐ**.

## Điều kiện lab

Ubuntu 24.04.5 LTS, kernel `6.8.0-155-generic`, Docker `29.10.1`, 2 vCPU, 2.048 MiB cấu hình và khoảng 1.967,61 MiB guest nhìn thấy. QEMU dùng `q35,kernel-irqchip=off`, WHPX, `-cpu host`. Cấu hình irqchip có thể ảnh hưởng latency qua overhead xử lý ngắt, mức ảnh hưởng chưa đo được. SSH và app công bố trên loopback của máy chủ. Trong guest, `ss` thấy `sshd` lắng nghe `*:22` và HTTPS Caddy trên `127.0.0.1:18443`. DB, API, Nginx và Keycloak không publish cổng trên guest. Ubuntu không có marker yêu cầu reboot và cache APT ngày 08/12 không báo gói upgradable. Trạng thái máy AWS và cập nhật ngoài thời điểm kiểm tra **NOT VERIFIED**. [Runtime](../evidence/phase7d-pre-cloud/guest-runtime-audit.txt) · [Chính sách pilot](PILOT_OPERATION_POLICY.md)

## Application security

| Kiểm tra | Trạng thái | Bằng chứng và phạm vi |
| --- | --- | --- |
| Authentication, JWT issuer/audience, RBAC và BOLA | PASS trong phạm vi regression và lab | JWT validator kiểm `iss`, thời hạn và `aud=edunest-api`. Regression chạy 10 trường hợp riêng của validator. VM trả 401 cho request không có token, 403 khi parent gọi Student List và teacher gọi lớp tenant kia. API công khai tạo tenant có rate limit riêng. |
| OIDC PKCE, refresh, logout, hết hạn | PASS trong phạm vi lab và regression | Client web công khai, standard flow S256, direct grants tắt, access token 900 giây, SSO idle 28.800 giây và tối đa 36.000 giây. Runner 7D đăng nhập qua authorization code và PKCE. Refresh chạy giữa các cửa sổ hỗn hợp. Logout lab được xác minh ở 7A.2, luồng browser sau build 7D dựa trên regression frontend. |
| CORS và CSRF | PASS trong phạm vi thiết kế và regression hiện có | API stateless sử dụng Bearer `Authorization`, frontend API same-origin. Keycloak production giới hạn redirect/web origin của app, API không dùng cookie xác thực. Chính sách DNS/TLS và origin production vẫn cần xác nhận khi triển khai. |
| XSS, SQL injection, upload | PASS các kiểm soát đã kiểm | React hiển thị dữ liệu qua escape mặc định, CSP hạn chế script về `'self'`. Mã import dùng placeholder JDBC/JPA, kiểm tiêu đề, loại tệp, hàng có công thức và multipart 2 MiB. Regression gồm Excel, guard upload và CSV escaping. Chưa có DAST toàn bộ API. |
| Excel resource exhaustion | PASS giới hạn nghiệp vụ, NOT VERIFIED sức chịu tải tệp dị thường | Số dòng được kiểm trước giao dịch ghi. Apache POI vẫn mở ZIP trước khi đếm hàng. Tệp nén, heap pressure và concurrent preview cực đoan chưa có phép đo đầy đủ. |
| Rate limit và brute force | PASS cấu hình, NOT VERIFIED tải ngoài lab | Nginx có 30 r/s cho API và 3 r/phút cho tạo tenant theo địa chỉ. Keycloak phát hiện brute force, `failureFactor=5`. Chưa xác minh trust proxy và người dùng cùng NAT trên public. |
| Audit và dữ liệu nhạy cảm | PASS kiểm soát hiện hữu, còn mục hardening | Role ứng dụng chỉ SELECT/INSERT vào audit, không có UPDATE/DELETE. Caddy cấu hình production lọc URI/headers, Nginx loại callback khỏi access log và log path không có query. Token SPA ở sessionStorage, yêu cầu duy trì CSP và kiểm soát XSS. Không xuất user rows hoặc token/số điện thoại vào hồ sơ gate. |

[Backend regression](../evidence/phase7d-pre-cloud/backend-rollback-regression.log) · [Frontend regression](../evidence/phase7d-pre-cloud/frontend-tests.log) · [Live cấu hình và headers](../evidence/phase7d-pre-cloud/guest-tls-session-audit.txt) · [Ma trận kiểm thử trước đó](../evidence/phase4-security/verification.md)

## PostgreSQL và dữ liệu lịch sử

- **PASS** 9 Flyway migrations, 16 bảng tenant có FORCE RLS. Runtime là `edunest_app`, không có `SUPERUSER`, `BYPASSRLS`, `CREATEROLE` hay `CREATEDB`. Keycloak và Flyway có role riêng. `TenantAwareTransactionManager` khởi tạo tenant context theo transaction. Giới hạn kết nối là PostgreSQL 24, Hikari 6, Keycloak 8.
- **FAIL validation lịch sử trong schema.** 39 foreign key trên schema app, gồm 10 same-tenant FK của V7 còn `NOT VALID`. Các FK này áp dụng cho thao tác mới, còn catalog chưa xác nhận toàn bộ dữ liệu cũ. Chạy đối soát chỉ đọc trên bốn tenant fixture, các chỉ mục sai liên kết, hóa đơn trùng, sai trạng thái, thiếu ngày thu, sai điểm danh và nhắc gửi lặp đều bằng 0. Dữ liệu thật **NOT VERIFIED**. Cần sao lưu và đối soát dữ liệu thực trước migration `VALIDATE CONSTRAINT` có nghiệm thu riêng.
- **Cần hardening grants.** `flyway_schema_history` đang nhận SELECT/INSERT/UPDATE/DELETE từ quyền mặc định cho `edunest_app`. Hạn chế bằng migration riêng sau khi kiểm regression startup, migration, upgrade và rollback. `email_fallback_daily_quota` là bộ đếm toàn cục có grants giới hạn. Không mở quyền trên schema trong đợt 7D.
- **Tương thích Flyway cần nghiệm thu.** Flyway hiện cảnh báo bản PostgreSQL đã kiểm tra dừng ở 17, trong khi guest và test dùng PostgreSQL 18.6. Cả chín migration và bài restore đã chạy thành công trên dữ liệu lab. Kiểm tra lại với phiên bản Flyway hỗ trợ PostgreSQL đích khi chốt release cloud. [Log cấu hình 250](../evidence/phase7d-pre-cloud/excel-250-db-regression.log)

[Catalog PostgreSQL](../evidence/phase7d-pre-cloud/guest-postgres-audit.txt) · [Đối soát dữ liệu](../evidence/phase7d-pre-cloud/historical-integrity-counts.txt) · [Tenant isolation suite](../evidence/phase7d-pre-cloud/tenant-isolation.txt)

## Hạ tầng và tách LAB khỏi production

| Kiểm tra | Kết quả |
| --- | --- |
| Quyền container và Docker socket | Năm container không privileged, không thêm capabilities và không mount Docker socket. Backend chạy user `edunest`, Keycloak user `1000`. Caddy và Nginx cấu hình default user của image. Docker group kiểu root-equivalent được cấp riêng cho tài khoản của VM cô lập. |
| Giới hạn và restart | Từng service có memory cap và `unless-stopped`, backup có giới hạn riêng. DB có Docker healthcheck, các service khác hiện dùng xác minh HTTP/OIDC ngoài Compose. Thiếu healthcheck Docker cho bốn service còn lại. |
| Logs và disk | Runtime dùng `json-file`, trường cấu hình container không ghi giới hạn xoay vòng log. Cần xác minh daemon defaults và chuẩn hóa rotation, đo filesystem, disk alerts và backup retention. Root guest dùng khoảng 9,18 GiB trước phép đo. |
| TLS và headers | HTTPS lab xác minh bằng CA của lab. App trả CSP, frame deny, nosniff, referrer và permissions policy. `/admin/` và realm `master` trả 403 qua đường công khai mô phỏng. Caddy production cấu hình HSTS, chưa xác nhận ACME hay HSTS trên domain production. |
| Credentials và artefact | Compose production yêu cầu secret DB/Keycloak, runtime roles tách riêng. Rà soát mẫu private key và định danh AWS trong cây ứng dụng không tìm thấy khớp. Production cần secret, realm, domain và TLS riêng, kiểm tra vòng đời secret và quyền Docker tối thiểu. |

[Runtime VM](../evidence/phase7d-pre-cloud/guest-runtime-audit.txt) · [Chứng minh TLS lab](../evidence/phase7d-pre-cloud/guest-tls-session-audit.txt) · [Danh mục tách môi trường](AWS_PRE_DEPLOYMENT_APPROVAL.md#tách-môi-trường)

## Vulnerability status — FAIL

Grype `0.122.1` chạy với database công khai dựng ngày 08/12/2026 06:21 UTC. Tải công cụ và CVE database, sau đó quét image archive offline trên Windows. Hash địa chỉ của cả năm image trùng với image đang chạy trên VM. Số bên dưới là lượt khớp package/advisory theo mức do scanner ghi, có thể lặp giữa gói, alias hoặc image. Ưu tiên xác minh theo advisory dự án, distro và tính năng sử dụng. [Tổng hợp](../evidence/phase7d-pre-cloud/grype-summary.json) · [Đối chiếu digest](../evidence/phase7d-pre-cloud/scan-runtime-image-mapping.json) · [DB metadata](../evidence/phase7d-pre-cloud/grype-db-status.txt)

| Image | Critical | High | Phạm vi ưu tiên |
| --- | ---: | ---: | --- |
| Backend | 19 | 27 | Các khớp High/Critical nằm ở thư viện Java đóng trong JAR runtime. Rà `tomcat-embed-core` và `tomcat-embed-websocket` `10.1.55`, đối chiếu Spring Boot BOM và các đường HTTP/2, WebSocket, clustering và proxy thực sự bật. |
| Frontend Nginx | 1 | 19 | Alpine `zlib` `1.3.2-r1` và các gói OpenSSL. |
| Caddy | 1 | 24 | `zlib` tương tự frontend, cộng Go modules và các gói TLS. |
| Keycloak | 8 | 104 | Keycloak `24.0.5`, Red Hat OpenJDK `17.0.14`, Bouncy Castle và Netty. |
| PostgreSQL | 3 | 212 | Các khớp Critical ở `openssl` và `libxml2` của base Debian. Tách gói OS và advisory riêng của PostgreSQL trước quyết định. |

- **Maven runtime FAIL.** Grype nhận diện package Java lồng trong `BOOT-INF/lib`. Apache xác nhận `CVE-2026-86350` ảnh hưởng Tomcat `10.1.55–10.1.59`, công bố mức Important và fix trong `10.1.60`. Kiểm tra điều kiện HTTP/2 nội bộ và các advisory còn lại trước khi chọn bản vá tương thích. [Apache Tomcat Security](https://tomcat.apache.org/security-10.html)
- **NPM audit PASS.** Audit package lock báo 0 advisory ở mọi mức trên 190 package. Base Nginx nằm trong phép quét image độc lập ở trên. [Báo cáo npm](../evidence/phase7d-pre-cloud/npm-audit.json)
- **Keycloak FAIL.** `CVE-2024-7341` và `CVE-2026-1486` khớp khoảng Maven công bố. Runtime có 0 SAML client và 0 identity provider, làm giảm độ phơi nhiễm cho riêng hai cấu hình này. Với OpenJDK, Grype đối chiếu `CVE-2026-114938` với gói trong image, cần xác minh bản vá trên JDK và tổ hợp CPU sẽ dùng. Kết quả hiện tại để mở High/Critical. [Advisory SAML](https://github.com/keycloak/keycloak/security/advisories/GHSA-5rxp-2rhr-qwqv) · [Advisory IdP](https://github.com/advisories/GHSA-37gf-gmxv-74wv) · [Red Hat JDK](https://access.redhat.com/kb/7150203)
- **Base image FAIL.** Xác minh `CVE-2026-4738` của Alpine và `CVE-2026-63073` của OpenSSL Debian với feed distro, gồm các bản vá backport. Dùng digest của image thay thế khi nghiệm thu. [Alpine SecDB](https://security.alpinelinux.org/vuln/CVE-2026-4738) · [Debian Security Tracker](https://security-tracker.debian.org/tracker/CVE-2026-63073)

Giữ release hiện tại trong lab. Với từng bản vá, lưu digest cũ, build AMD64 với base đã vá, quét lại, chạy backend/frontend, OIDC, role/RLS, Excel, queue, backup/restore và tải ghi bị ảnh hưởng trước nghiệm thu. Keycloak cần restore thử database cũ vào môi trường tách mạng và kiểm đường migration/rollback trước khi đổi phiên bản. Rollback Keycloak có migration schema cần restore snapshot phù hợp trong cửa sổ bảo trì. Chưa có nâng major tự động hay thay image bảo mật trên VM trong lúc benchmark.

## Các gate độc lập

| Gate | Kết luận |
| --- | --- |
| Full VM 2 GiB chỉ đọc | **PASS** với phạm vi đã đo 7A.2. Hai tenant gốc, 35.983 request, 0 lỗi, Student List p95 95,53 ms. Lượt đầu p95 568,95 ms giữ trạng thái FAIL và nguyên nhân gốc UNKNOWN. [Benchmark và điều tra](FULL_VM_2GB_BENCHMARK.md) |
| Mixed read/write | **FAIL**. 10 VU, đủ 30 phút, 34.419 phản hồi API, 0 lỗi. Student List p95 655,77 ms tổng cộng và tối đa 1.528,35 ms theo cửa sổ, 6/15 cửa sổ vượt 500 ms. Cập nhật hồ sơ học viên **NOT VERIFIED** vì chưa có endpoint. [Benchmark](FULL_VM_2GB_BENCHMARK.md#soak-đọcghi-7d-trên-release-mới) |
| Excel pilot | **PASS** về giới hạn cấu hình, rollback và receipt. [Báo cáo Excel](EXCEL_IMPORT_RELIABILITY_REPORT.md) |
| Notification Queue | **PASS** suite 16 test outbox/transport giả, cộng regression scheduler và cấu hình provider. Mixed kiểm lịch sử API và DB thấy 0 event trùng khóa. Gửi thật và worker dispatch trong lúc mixed **NOT VERIFIED**. [Suite](../evidence/phase7d-pre-cloud/backend-rollback-regression.log) · [Đối soát queue](../evidence/phase7d-pre-cloud/mixed-integrity-verified.txt) |
| Tenant isolation | **PASS** 21 kịch bản regression trong lab cùng kiểm tra live khác vai trò/tenant. Validation lịch sử của 10 FK là điều kiện độc lập. |
| Historical integrity | **PASS** trên dữ liệu tổng hợp đối soát, **NOT VERIFIED** với dữ liệu triển khai thật. |
| Backup và restore | **PASS** snapshot trong tải ở cửa sổ riêng, SHA-256 của bốn tệp hợp lệ. Restore tách mạng trong 17 giây, có hai DB, bốn tenant, 10.800 học viên, 12 identity, ba receipt, ba event và attempt `UNKNOWN`, 16 bảng FORCE RLS. Kiểm tra RLS dưới role runtime và mã hóa/giải mã vòng kín. [Log restore](../evidence/phase7d-pre-cloud/mixed-backup-restore.log) |
| Release artifacts | **PASS** AMD64 build ngoài guest, verify checksum, nạp và giữ tag trong cấu hình lab. Bundle frontend đóng gói issuer lab, cần build lại với auth domain đã duyệt cho production. [SHA-256](../evidence/phase7d-pre-cloud/release-tar-sha256.txt) · [Guest load](../evidence/phase7d-pre-cloud/guest-release.log) · [Kiểm tra file triển khai](../evidence/phase7d-pre-cloud/guest-release-persistence.txt) |
| Synthetic cleanup | **PASS** inventory và dry-run chỉ đọc, **BLOCKED** xóa vĩnh viễn. [Kế hoạch](SYNTHETIC_TENANT_CLEANUP_PLAN.md) |
| AWS account eligibility | **NOT VERIFIED** theo account, quyền Launch và áp dụng credits. Phase 7E **BLOCKED**. [Phiếu duyệt](AWS_PRE_DEPLOYMENT_APPROVAL.md) |
| Monthly gross cost | **25,802 USD/tháng** theo 730 giờ, gp3 30 GiB và một IPv4. Snapshot, thuế, egress vượt quota, Unlimited tính riêng. [Dự toán](MONTHLY_COST_ESTIMATION.md) |
| Estimated credit consumption | **25,802 USD/tháng** trong kịch bản toàn bộ gross trừ vào credit. Với 100,87 USD số dư từng báo, tương đương 3,91 tháng nếu chưa đến mốc hết Free Plan hoặc hết hạn credit. **NOT VERIFIED** với account thực. |

## Điều kiện còn mở trước phê duyệt

1. Phân loại và xử lý High/Critical trên digest cuối cùng. Cổng public, ACME, cấu hình trust proxy, log rotation, Docker healthcheck và thu hẹp grants Flyway còn phải nghiệm thu.
2. Xác minh validation của các FK lịch sử sau khi đối soát dữ liệu thật. Kiểm thử cập nhật học viên sau khi có luồng nghiệp vụ và chạy lại tải hỗn hợp với Student List p95 ≤ 500 ms, kiểm soát tác vụ nền trên host.
3. Xác minh eligibility, credit, quota, mốc kết thúc và phê duyệt của chủ dự án. Chưa tạo tài nguyên AWS, đổi Paid Plan, gửi SMS/email hoặc tải backup lên cloud.

## Cập nhật remediation 7D

09/12/2026. Remediation đã xác minh V12, 10/10 FK, quyền Flyway runtime bị chặn, và restore 33 giây. Các bảng phía trên là bằng chứng trước remediation. Gate chính thức xem [Final Release Acceptance](FINAL_RELEASE_ACCEPTANCE_REPORT.md) và [Vulnerability Remediation](VULNERABILITY_REMEDIATION_REPORT.md).
