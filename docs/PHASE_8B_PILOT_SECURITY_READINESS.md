# Phase 8B — Nghiệm thu bảo mật và release pilot

**Ngày 15/12/2026. Internal Private Pilot hoạt động. Restricted External Pilot chờ nghiệm thu release và hạ tầng truy cập. Public Commercial Production chưa được duyệt.**

Hồ sơ quyết định cuối đã đối chiếu hai tar, năm scanner targets, VEX Spring và bản vá CA Keycloak. Hai VEX ở trạng thái chờ duyệt và Keycloak chờ người phụ trách ghi nhận phạm vi truststore. [Hồ sơ nghiệm thu cuối](PHASE_8_FINAL_SECURITY_ACCEPTANCE.md)

**Kết quả hiện hành RC2. Build/export và smoke local PASS. Restricted External Pilot BLOCKED. PRODUCTION READY: NOT APPROVED.** Đã xử lý zlib và 19 High của Frontend, cùng 4 High glibc của Backend. Quét toàn bộ năm image còn 3 Critical raw và 0 High. Hai VEX Spring đã gắn digest Backend cuối cùng và chờ ký. Keycloak còn một kết quả raw với bằng chứng truststore đã vá theo đúng digest. Các phần RC1 bên dưới lưu lịch sử và hướng dẫn migration. [Nghiệm thu RC2](PHASE_8_RC2_SECURITY_REMEDIATION.md) · [VEX RC2](../evidence/phase8/rc2/spring-vex-draft.json)

## Ba kết quả Critical từ bản quét trước

Grype từng ghi 3 Critical cho bộ CMP436. Bảng dưới phân biệt xếp hạng của scanner với advisory gốc và ghi phạm vi bằng chứng. Việc kiểm xem đường code có dùng thành phần bị ảnh hưởng không dùng payload khai thác.

| Kết quả | Phiên bản và điều kiện | Kết luận kỹ thuật |
| --- | --- | --- |
| `CVE-2026-47884` / `GHSA-pc63-qcmh-9cmg` | `spring-webmvc 6.2.19`. Spring xếp Medium. Điều kiện gồm `XsltView` và mapping wildcard render view với tên view không khai báo. Bản sửa 6.2.20 theo kênh Enterprise, 7.0.9 theo OSS. [Spring](https://spring.io/security/cve-2026-47884/) | Đủ bằng chứng đề xuất VEX `not_affected` với lý do đường code dễ tổn thương không có trong ứng dụng đã kiểm. Hai JAR không tham chiếu `XsltView`. Test runtime Phase 7.5 không có bean XSLT và kiểm 52 handler ứng dụng đều là REST hoặc `ResponseBody`. |
| `CVE-2026-47890` / `GHSA-j9f9-w8pj-32f8` | `spring-webmvc 6.2.19`. Spring xếp Low. Điều kiện gồm SSE truyền view fragments và dữ liệu có thể do bên ngoài tác động. Bản sửa 6.2.20 Enterprise hoặc 7.0.9 OSS. [Spring](https://spring.io/security/cve-2026-47890/) | Đủ bằng chứng đề xuất VEX `not_affected` cho ứng dụng đã kiểm. Hai JAR không tham chiếu emitter hay view fragment trong class ứng dụng. Test runtime Phase 7.5 không có SSE/fragment handler khai báo. Duyệt lại nếu bổ sung MVC view hoặc SSE. |
| `CVE-2026-91403` | Red Hat OpenJDK 21 headless `21.0.13.1.2-1.2.el9`. Điều kiện là Java tin truststore chưa loại bỏ các CA liên quan. Red Hat chỉ dẫn xử lý bằng RPM `ca-certificates` sửa `CVE-2026-114406`. [Red Hat OpenJDK](https://access.redhat.com/security/cve/CVE-2026-91403) · [RHSA-2026:88459](https://access.redhat.com/errata/RHSA-2026:88459) | Bản vá truststore đã có trên image Keycloak `sha256:500ff883…`. RPM là `2026.2.92_v9.0.319-90.3.el9_8` và Java `cacerts` trỏ tới truststore OS Red Hat. Tái sử dụng image này trong ứng viên nếu cấu hình chạy giữ truststore đã kiểm. |

[Quét backend gốc](../evidence/phase7d-pre-cloud/manual-remediation/backend-tomcat-hardened/grype.json) · [Quét Keycloak gốc](../evidence/phase7d-pre-cloud/manual-remediation/keycloak-optimized/grype.json) · [Phân tích hai JAR](../evidence/phase8/spring-mvc-artifacts.txt) · [Truststore Keycloak](../evidence/phase8/keycloak-truststore.txt)

Trạng thái nghiệm thu ba mục trên gồm **một bản vá đã xác minh có sẵn và hai đề xuất VEX có bằng chứng**. Hai đề xuất đã gắn với digest Backend RC1, vẫn **PENDING ACCEPTANCE**. Phân tích xác nhận JAR trích từ image RC1 trùng SHA-256 đầu vào và không thấy dấu hiệu XSLT/SSE ở 144 class ứng dụng. Báo cáo quét giữ đủ các kết quả. [VEX theo digest](../evidence/phase8/rc1-spring-vex-draft.json) · [Bằng chứng trong image](../evidence/phase8/rc1-image-inputs.txt)

## Kiểm thử bảo mật CRUD

**13/13 phép kiểm có mục tiêu đạt**, gồm 10 kiểm tra JWT và 3 kiểm tra điều kiện Spring MVC. Trên bản sao AWS, Keycloak cấp phiên Authorization Code + PKCE S256 thật. Backend trả 401 khi không xác thực, 403 cho phụ huynh và 404 khi quản trị tenant B đọc/sửa/xóa UUID tenant A. Test giữ FORCE RLS, FK validate, hóa đơn đã thanh toán và điểm danh. Audit ghi mã thao tác, UUID và trạng thái thay vì thông tin liên hệ. [JWT và MVC](../evidence/phase8/targeted-security-tests.txt) · [CRUD trên bản sao AWS](../evidence/phase8/live-crud-api.txt) · [Quy tắc audit và V13](PHASE_7_5_STUDENT_MANAGEMENT_ENHANCEMENT.md)

## Điều kiện của từng mức truy cập

| Mức | Cổng còn lại |
| --- | --- |
| Internal Private Pilot | Giữ bản CMP436 trên EC2 và SSH giới hạn `/32`, Caddy loopback. Chỉ sử dụng dữ liệu tổng hợp trong phạm vi được nghiệm thu. |
| Restricted External Pilot | Duyệt đúng digest ứng viên và VEX, kiểm lại issuer/PKCE/JWT/deny path qua ingress dự kiến. Chỉ mời hai chủ trung tâm sau kiểm allowlist, cô lập tenant, backup/restore và bàn giao. |
| Public Commercial Production | Vẫn cần nghiệm thu độc lập, dữ liệu và tuân thủ, nghiệm thu tải hỗn hợp, giám sát, ứng phó sự cố, giữ log và phục hồi vận hành. |

## Cập nhật AWS và rollback

1. Chốt domain theo phương án truy cập, kiểm CA và hostname, `issuer`, redirect/logout, CORS và PKCE. Gói nội bộ build với `auth.edunest.test` cần frontend đúng Auth URL sau khi chốt hostname. Chuẩn bị config và manifest mới vì `aws-demo.sh` hiện kiểm danh sách image của CMP436. Xin duyệt trước khi chuyển gói.
2. Giữ gói CMP436, SHA-256 và cấu hình `0700`/`0600` phù hợp. Chụp snapshot hai DB nhất quán, giữ gói mã hóa ngoài host, xác thực checksum và restore. Chốt cửa sổ bảo trì, giữ ingress, áp dụng migration rồi kiểm đăng nhập, CRUD, audit, RLS, dung lượng và 5/5 container. SMS/email thật tiếp tục tắt.
3. Đưa hệ thống về chế độ ngừng ghi khi rollback, giữ một backup hiện trạng sau cập nhật và kiểm tra chênh lệch học viên, ghi danh, hóa đơn và identity. Đổi image không đảo migration V13. Chỉ dùng binary cũ với schema V13 sau khi đã thử trên clone, gồm cả hành vi của hồ sơ lưu trữ. Nếu không tương thích, chủ dự án duyệt downtime và quy trình đối soát phần dữ liệu phát sinh, phục hồi song song trước khi chuyển dịch vụ.

[Kế hoạch truy cập](PHASE_8_REAL_USER_PILOT_PLAN.md) · [Backup/restore](PHASE_8A_AWS_BACKUP_RECOVERY_REPORT.md)

## Release local

**Build/export và kiểm thử hai image Linux AMD64: PASS. Triển khai AWS và Restricted External Pilot: BLOCKED.** Đã build từ nguồn `188aa59b1659f97dbf22cfc4fd7255d8af63c34c`. Hai image có OCI labels `revision`, `version`, `created`. JAR trong Backend và 43 file tĩnh trong Frontend khớp byte với build inputs. Giữ ba image PostgreSQL, Keycloak và Caddy từ CMP436. [Manifest đầy đủ](../evidence/phase8/release-candidate-manifest.json) · [Manifest đầu vào](../evidence/phase8/release-prebuild-manifest.json) · [Kiểm cấu hình Compose](../evidence/phase8/rc1-compose-validation.txt)

| Image | OCI index digest | Critical | High | Medium | Low | Unknown |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `edunest-backend:phase8-rc1` | `sha256:d994f0f8b29f57fd16a0037009dd7da428d50d6afcf284512339bec33999e6a2` | 2 | 4 | 286 | 17 | 6 |
| `edunest-frontend:phase8-rc1` | `sha256:1f816f839838621555e0a3391b3d9d603fc7dc6b0e868d5cc847517c92c7a2b4` | 1 | 19 | 17 | 3 | 0 |

Các số trên đếm match theo package. Grype `0.122.1`, DB schema `v6.1.10`, build `2026-12-14T06:33:18Z`. Digest config của target quét trùng digest config AMD64 trong manifest. [Tổng hợp quét](../evidence/phase8/rc1-scan-summary.json) · [Phiên bản DB](../evidence/phase8/grype-db-status.txt)

- Scanner ghi **3 Critical**. Phép kiểm hiện có ghi nhận **0 Critical đã xác minh ảnh hưởng runtime**, **2 đề xuất VEX chờ duyệt** và **1 Critical chưa kết luận ảnh hưởng runtime**. Critical còn mở là `CVE-2026-4738` trên `zlib 1.3.2-r1` của Frontend. Mô tả upstream nêu GDAL, còn Alpine ghi fix cho gói zlib ở `1.4-r0`. Giữ finding mở và xác minh bản vá trên một digest mới trước khi duyệt. [Alpine Security Tracker](https://security.alpinelinux.org/vuln/CVE-2026-4738)
- Backend có bốn High đều là `CVE-2026-136270` trên các gói glibc Ubuntu. Ubuntu công bố bản vá `2.43-2ubuntu2.8` cho Resolute. Frontend có 19 High trên BusyBox, OpenSSL và libxml2. Phiên bản vá và CVE từng gói có trong tổng hợp scan. Đánh giá nhóm Unknown trong Backend trước khi duyệt. [Ubuntu](https://ubuntu.com/security/CVE-2026-136270) · [Danh sách CVE và phiên bản vá](../evidence/phase8/rc1-scan-summary.json)

Smoke thử chính hai image trên bản sao AWS local: Nginx phục vụ SPA, proxy Spring, chặn actuator và trả 401 khi chưa xác thực. Ba phiên Keycloak PKCE thật kiểm CRUD, Import Excel, lớp học, tenant isolation, quyền, bảo toàn hóa đơn và điểm danh. Schema V13 và 16 bảng FORCE RLS giữ nguyên. Cả hai container có 0 OOM và 0 restart. Kết quả desktop/mobile, restore và 13 test issuer/audience/MVC trước đó vẫn được dùng làm bằng chứng. [Smoke RC1](../evidence/phase8/rc1-integration.txt) · [Phase 8A](PHASE_8A_AWS_BACKUP_RECOVERY_REPORT.md)

Gói local gồm hai image mới, overlay Compose, manifest, SHA-256 và runbook. Frontend dùng `https://auth.edunest.test` cho pilot nội bộ. Trước khi triển khai cần xử lý các phát hiện còn mở, chốt VEX theo digest, chốt hostname và kiểm ingress, chuẩn bị backup ngay trước đổi phiên bản và kiểm khả năng rollback trên schema V13. [Checksum và kích thước gói](../evidence/phase8/rc1-package.json) · [Runbook](PHASE_8_RC1_DEPLOYMENT_RUNBOOK.md)
