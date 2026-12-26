# Phase 8 RC2 — Xử lý bảo mật và nghiệm thu ứng viên

**15/12/2026 · Build/export Linux AMD64 và smoke local PASS · Restricted External Pilot BLOCKED · PRODUCTION READY: NOT APPROVED.** AWS đang phục vụ Private Pilot CMP436 qua SSH tunnel theo lần nghiệm thu trước. Công việc RC2 chạy trên Docker Desktop local.

## Build và nguồn

Hai Dockerfile trong `infra/deployment/phase8-rc2/` chỉ vá gói runtime từ repo chính thức Alpine và Ubuntu. Nguồn ứng dụng là `188aa59b1659f97dbf22cfc4fd7255d8af63c34c`. Revision OCI `879c9dbf49f04f1552a024b2f720799225395971` bổ sung hai Dockerfile trên ref local `codex/phase8-rc2-source`. Build bắt đầu từ đúng digest RC1. Metadata OCI `revision`, `version`, `created` có trong manifest. JAR Backend và toàn bộ 43 file tĩnh Frontend khớp SHA-256 với RC1. [Manifest](../evidence/phase8/rc2/release-candidate-manifest.json) · [Nguồn](../evidence/phase8/rc2/source-revision.txt) · [Đối chiếu payload](../evidence/phase8/rc2/image-inputs.txt)

| Image | Build/export | Digest OCI index | Archive |
| --- | --- | --- | ---: |
| `edunest-backend:phase8-rc2` | PASS | `sha256:91118a3d26997c77f6c45e559c2a5836fb8369a3de5e7f117cf6f5400ec7dadd` | 277.261.312 byte |
| `edunest-frontend:phase8-rc2` | PASS | `sha256:5c1cc76abc5dcbedc8eb0255fa2df5f8665a59e7c6f7386cf5534a7847052e29` | 33.468.416 byte |

Hai tar ứng viên có tổng **310.729.728 byte**. Lưu tar, manifest và [SHA256SUMS.txt](../backups/phase8-aws/rc2/SHA256SUMS.txt) trong `backups/phase8-aws/rc2/`. Gói triển khai RC2 chờ nghiệm thu bảo mật. PostgreSQL, Keycloak và Caddy dùng lại digest đã lưu của CMP436. Manifest ghi riêng OCI index, platform manifest và config. Grype đọc hai tar ứng viên và ba image tái sử dụng, với config digest khớp từng image trong manifest. [Bản kê SHA-256 và digest](../evidence/phase8/rc2/release-candidate-manifest.json)

## Kết quả quét

Grype 0.122.1 với cùng DB v6.1.10 build `2026-12-14T06:33:18Z` cho RC1 và RC2. Các số dưới đây đếm từng cặp lỗ hổng–package. Kết quả quét giữ nguyên cả ba Critical còn báo. [DB](../evidence/phase8/rc2/grype-db.txt) · [RC1](../evidence/phase8/rc1-scan-summary.json) · [RC2](../evidence/phase8/rc2/scan-summary.json)

| Image | Critical | High | Medium | Low | Unknown |
| --- | ---: | ---: | ---: | ---: | ---: |
| Backend RC1 | 2 | 4 | 286 | 17 | 6 |
| Backend RC2 | 2 | 0 | 266 | 17 | 6 |
| Frontend RC1 | 1 | 19 | 17 | 3 | 0 |
| Frontend RC2 | 0 | 0 | 6 | 0 | 0 |
| PostgreSQL tái sử dụng | 0 | 0 | 3 | 0 | 0 |
| Keycloak tái sử dụng | 1 | 0 | 29 | 33 | 0 |
| Caddy tái sử dụng | 0 | 0 | 4 | 0 | 1 |

## Quyết định từng Critical và High

Frontend chạy Nginx 1.31.10 trên Alpine 3.24.4. Nginx liên kết `libz.so.1` và OpenSSL 3. Image phục vụ dist của build nhiều giai đoạn. Kiểm tra PATH runtime không có Node.js, npm, npx, GCC và make. Advisory mô tả luồng GDAL dùng `infback9`. Chưa xác nhận được một đường request EduNest gọi luồng đó. Đã cập nhật zlib tại runtime theo mốc bản vá Alpine. Backend dùng Ubuntu Resolute 26.04.1. CVE glibc yêu cầu quyền thực thi cục bộ theo advisory Ubuntu. Bản vá cập nhật bốn gói đồng phiên bản và giữ user chạy ứng dụng là `edunest`. [Kiểm tra runtime](../evidence/phase8/rc2/frontend-runtime.txt) · [Alpine](https://security.alpinelinux.org/vuln/CVE-2026-4738) · [Ubuntu](https://ubuntu.com/security/CVE-2026-136270)

| Phát hiện | Xử lý và rủi ro tồn đọng | Trạng thái |
| --- | --- | --- |
| Frontend Critical CVE-2026-4738 | zlib `1.4-r0` | FIXED |
| Frontend High CVE-2026-140044 (3 kết quả) | `busybox`, `busybox-binsh`, `ssl_client` `1.37.0-r32` | FIXED |
| Frontend High CVE-2026-124709, CVE-2026-107494, CVE-2026-121482, CVE-2026-84786, CVE-2026-107493 (10 kết quả) | `libcrypto3`, `libssl3` `3.5.10-r0` | FIXED |
| Frontend High CVE-2026-86143, CVE-2026-86140, CVE-2026-86142, CVE-2026-11979, CVE-2026-86138, CVE-2026-86139 (6 kết quả) | `libxml2` `2.13.9-r5` | FIXED |
| Backend High CVE-2026-136270 (4 kết quả) | `libc6`, `libc-bin`, `libc-gconv-modules-extra`, `locales` `2.43-2ubuntu2.8` | FIXED |
| Backend Critical CVE-2026-47884 | Spring MVC 6.2.19; điều kiện advisory cần `XsltView` và wildcard cho tham số tên view không chỉ định. Kiểm tra 144 class ứng dụng, không có XSLT bean/resolver và 52 handler đều REST. | ACCEPTANCE PENDING, đề xuất NOT AFFECTED |
| Backend Critical CVE-2026-47890 | Spring MVC 6.2.19; điều kiện advisory cần luồng SSE với view fragment. Kiểm tra runtime và 144 class chưa thấy handler hoặc dấu hiệu luồng đó. | ACCEPTANCE PENDING, đề xuất NOT AFFECTED |
| Keycloak Critical CVE-2026-91403 | Grype gắn cờ OpenJDK 21. Red Hat xử lý đường tin cậy CA trong gói `ca-certificates`. Keycloak đúng OCI digest `sha256:500ff883735cee52a02ffc5f018a6fcdb1501d3b9aea2ea2b43ec3fc551abdeb` có `2026.2.92_v9.0.319-90.3.el9_8`; cacerts mặc định trỏ vào truststore hệ điều hành. Áp dụng kết luận này cho JVM và truststore đã kiểm. Nếu đổi image hoặc cấu hình truststore cần đối chiếu lại. | MITIGATED |

[Gói Alpine thực tế](../evidence/phase8/rc2/frontend-packages.txt) · [Alpine SecDB](https://secdb.alpinelinux.org/v3.24/main.json) · [Gói Ubuntu thực tế](../evidence/phase8/rc2/backend-packages.txt) · [Red Hat CVE](https://access.redhat.com/security/cve/cve-2026-91403) · [Red Hat errata](https://access.redhat.com/errata/RHSA-2026:88459) · [Xác minh truststore](../evidence/phase8/keycloak-truststore.txt)

Spring cung cấp bản vá 6.2.20 qua kênh Enterprise và 7.0.9 qua OSS cho hai advisory. RC2 giữ Spring 6.2.19 và giữ bằng chứng phân tích đường thực thi để người phụ trách quyết định. Hai đề xuất VEX gắn đúng OCI index, AMD64 manifest và config của Backend RC2. Không có Critical hoặc High nào **được xác nhận ảnh hưởng thực tế** trong phạm vi đã kiểm, nhưng cả hai Critical Spring vẫn chờ người chịu trách nhiệm ký. Nếu không chấp nhận VEX, đánh giá một nhánh Spring được vá, tương thích và chạy lại các phép kiểm bị ảnh hưởng trước triển khai. [Advisory XSLT](https://spring.io/security/cve-2026-47884/) · [Advisory SSE](https://spring.io/security/cve-2026-47890/) · [VEX RC2](../evidence/phase8/rc2/spring-vex-draft.json)

## Kiểm thử local

| Hạng mục | Bằng chứng |
| --- | --- |
| PostgreSQL và dữ liệu lịch sử | Flyway V13, 16 bảng FORCE RLS, lớp CMP436 khôi phục, điểm danh lịch sử và bảo vệ hóa đơn đã thanh toán trên bản sao |
| OIDC và phân quyền | Ba phiên Keycloak Authorization Code + PKCE có role/tenant thực. Kiểm CENTER_ADMIN, tenant khác, quyền sai và truy cập vô danh |
| JWT issuer/audience và điều kiện Spring MVC | Kế thừa 13/13 test RC1 trên JAR byte-identical, gồm các trường hợp issuer/audience. Smoke RC2 xác minh token hợp lệ từ Keycloak và đi qua API thật |
| CRUD và lớp | Tạo, xem, sửa có lưu, lưu trữ, khôi phục, xóa học viên; preview/import/receipt Excel và ghi danh lớp |
| Routing và HTTPS | Nginx phục vụ SPA và JS, API proxy, 401 vô danh và actuator 404. Caddy TLS local xác minh chuỗi tin cậy bằng CA của lab và xác minh hostname cho deep link |
| Runtime | Backend và Frontend đúng OCI index, `oom=false`, `restarts=0` trong smoke |

Kiểm thử HTTPS qua Caddy và kiểm thử đăng nhập Keycloak chạy trên hai đường loopback local. OIDC qua hai hostname bên ngoài vẫn là cổng cần xác minh. Phase 8A backup/restore và V12 → V13 được kế thừa. [Smoke RC2](../evidence/phase8/rc2/integration.txt) · [JWT và Spring MVC](../evidence/phase8/targeted-security-tests.txt) · [Phase 8A](PHASE_8A_AWS_BACKUP_RECOVERY_REPORT.md)

## Phê duyệt trước cập nhật AWS

1. Người phụ trách xem xét hai VEX và xác nhận xử lý CVE Keycloak theo đúng digest và cấu hình truststore. Chốt manifest sau quyết định và quét lại nếu thay đổi image hoặc hồ sơ phát hành.
2. Chốt hai hostname, thiết kế Access, ngân sách domain và đo RAM trước khi chọn bộ image phát hành. Frontend RC2 đang đóng gói issuer nội bộ.
3. Xin duyệt riêng cửa sổ triển khai. Dùng thứ tự và tiêu chí an toàn của runbook V12 → V13 sau khi cập nhật tag, manifest và overlay cho bộ image được duyệt. Backup mã hóa DB ứng dụng và Keycloak ngay trước migration, xác minh restore ở đích riêng. Nếu phải quay về V12 sau khi đã migrate, phục hồi bản backup V12 cùng cấu hình và image CMP436 vào đích riêng trước khi chuyển lại lưu lượng.
4. Giữ chế độ bảo trì nếu sai digest, TLS/OIDC lỗi, phát hiện sai lệch dữ liệu hoặc RLS, hoặc runtime có OOM/restart. Chỉ cấp quyền khi cổng bảo mật và smoke trên đường truy cập cuối cùng đã đạt.

[Kế hoạch truy cập](PHASE_8_REAL_USER_PILOT_PLAN.md) · [Runbook V12 → V13 và rollback](PHASE_8_RC1_DEPLOYMENT_RUNBOOK.md)
