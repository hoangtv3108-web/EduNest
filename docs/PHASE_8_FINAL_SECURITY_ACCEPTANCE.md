# Phase 8 — Hồ sơ nghiệm thu bảo mật cuối

Ngày 16/12/2026, chủ dự án đã quyết định cả ba finding theo đúng OCI index trong hồ sơ này và cho phép cập nhật AWS theo các điều kiện đã duyệt. Trạng thái vận hành hiện hành được ghi trong checklist phát hành. [Checklist](PRODUCTION_RELEASE_CHECKLIST.md)

## Quyết định của chủ dự án ngày 16/12/2026

Quyết định được chủ dự án cung cấp trực tiếp trong cuộc trao đổi triển khai. Giữ nguyên ba phát hiện raw Critical và kết quả Grype gốc.

| Finding | OCI index | Quyết định |
| --- | --- | --- |
| CVE-2026-47884 | `sha256:91118a3d26997c77f6c45e559c2a5836fb8369a3de5e7f117cf6f5400ec7dadd` | `NOT_AFFECTED` trong bản Backend RC2 không có đường thực thi XSLT nêu trong advisory. |
| CVE-2026-47890 | `sha256:91118a3d26997c77f6c45e559c2a5836fb8369a3de5e7f117cf6f5400ec7dadd` | `NOT_AFFECTED` trong bản Backend RC2 không có handler SSE kết hợp view fragment. |
| CVE-2026-91403 | `sha256:500ff883735cee52a02ffc5f018a6fcdb1501d3b9aea2ea2b43ec3fc551abdeb` | `MITIGATED` khi JVM Keycloak dùng kho CA Red Hat đã vá và không có ghi đè truststore chưa xử lý. |

Artifact và cấu hình release local đáp ứng phạm vi trên. Trước khi mở ingress, đối chiếu digest và mount, cấu hình cùng JVM flags hiệu lực trên EC2. Nếu digest hoặc đường sử dụng truststore thay đổi, dừng cập nhật để đối chiếu lại. [Bằng chứng kiểm artifact và cấu hình](../evidence/phase8c/public-security-verification.txt)

### Đối chiếu Backend cho mẫu HTML nhắc học phí

Ứng viên `edunest-backend:html-reminder-20261217`, OCI AMD64 `sha256:06d13c7be07c325613dd35d0fd01cf9fa92845eb7ee38880a26c1685a8bd1aa8`. JAR lấy từ chính image trùng SHA-256 với JAR đã so sánh. 15 mục thay đổi chỉ thuộc bốn lớp nhắc phí và lớp lồng. Handler MVC, thư viện và cấu hình ứng dụng khớp với RC2. Trên nguồn ứng viên và PostgreSQL V13 cô lập, `SpringMvcExposureTest` đạt 3/3, gồm xác minh không có bean XSLT, 52 handler ứng dụng đều trả REST và không có handler SSE/view fragment. Kết quả Grype vẫn ghi hai Critical cũ. [Bằng chứng](../evidence/phase8c/html-reminder-regression.txt)

- CVE-2026-47884. Không có XSLT view và không có đường định tuyến của ứng dụng dẫn đến render XSLT view. Đề xuất `NOT_AFFECTED` theo digest ứng viên. [Advisory Spring](https://spring.io/security/cve-2026-47884/)
- CVE-2026-47890. Không có handler phát view fragment qua SSE. Đề xuất `NOT_AFFECTED` theo digest ứng viên. [Advisory Spring](https://spring.io/security/cve-2026-47890/)

Hai đề xuất đang chờ chủ dự án ghi nhận riêng theo digest mới. Kết quả nghiệm thu Keycloak hiện hành tiếp tục áp dụng cho image và cấu hình Keycloak đã triển khai.

Kiểm tra trên EC2 trước cutover và trên canary đã xác nhận Keycloak chạy đúng OCI index ở bảng trên. JVM dùng kho CA Red Hat mặc định, không có tập tin truststore riêng hoặc tham số JVM ghi đè. Hai mount hiện hữu chỉ chứa realm import và theme. Đã đối chiếu lại truststore khi chuyển Caddy sang bind công khai. [Canary](../evidence/phase8c/aws-public-v13-canary.txt) · [Bind công khai](../evidence/phase8c/aws-public-bind.txt)

Hồ sơ ngày 15/12/2026 áp dụng cho RC2 local, revision recipe `879c9dbf49f04f1552a024b2f720799225395971`, nguồn ứng dụng `188aa59b1659f97dbf22cfc4fd7255d8af63c34c`. Đã đối chiếu lại SHA-256 của hai tar, tổng 310.729.728 byte, cùng config digest của năm kết quả Grype. Dùng danh mục gói và vị trí thành phần trong Grype JSON của RC2, JAR inventory, RPM evidence và manifest để xác minh ba phát hiện. [Đối chiếu](../evidence/phase8/final-security-crosscheck.txt) · [Manifest](../evidence/phase8/rc2/release-candidate-manifest.json)

Ngày 16/12/2026, kiểm lại hai artifact trong Docker Desktop theo OCI index và không kết nối mạng. Backend khớp digest trong VEX và SHA-256 của JAR. Kết quả đọc 144 class khớp hồ sơ kiểm handler trước đó. Keycloak dùng kho CA Red Hat qua đường dẫn mặc định của JVM, không có `jssecacerts` thay thế hoặc tập tin truststore bổ sung. Không đổi kết quả Grype hoặc trạng thái VEX. [Bằng chứng kiểm lại](../evidence/phase8c/public-security-verification.txt) · [Bản vá Red Hat](https://access.redhat.com/errata/RHSA-2026:88459)

## Hồ sơ đề xuất trước quyết định

| CVE / image / OCI index | Raw / advisory | Bản vá và điều kiện runtime | Bằng chứng và rủi ro còn lại | Đề xuất | Người duyệt / trạng thái |
| --- | --- | --- | --- | --- | --- |
| CVE-2026-47884 · Backend RC2 · `sha256:91118a3d26997c77f6c45e559c2a5836fb8369a3de5e7f117cf6f5400ec7dadd` | Grype Critical, GHSA-pc63-qcmh-9cmg. Spring Medium. [Advisory](https://spring.io/security/cve-2026-47884/) | Spring MVC 6.2.19 ở dải ảnh hưởng. Advisory yêu cầu `XsltView` và mapping `/**` dẫn đến render view với tên không chỉ định. Bản vá Spring 6.2.20 Enterprise hoặc 7.0.9 OSS. | Kiểm 144 class và inventory handler runtime. Spring có thể thay đổi hành vi nếu bổ sung view resolver, mapping tổng quát hoặc cấu hình/plugin mới. | VEX `not_affected`, vulnerable code not in execute path | Chủ dự án hoặc người phụ trách bảo mật độc lập với người soạn VEX · Chờ duyệt |
| CVE-2026-47890 · Backend RC2 · `sha256:91118a3d26997c77f6c45e559c2a5836fb8369a3de5e7f117cf6f5400ec7dadd` | Grype Critical, GHSA-j9f9-w8pj-32f8. Spring Low. [Advisory](https://spring.io/security/cve-2026-47890/) | Spring MVC 6.2.19 ở dải ảnh hưởng. Advisory yêu cầu SSE mang view fragment và người dùng kiểm soát dữ liệu truyền sang người khác. Bản vá Spring 6.2.20 Enterprise hoặc 7.0.9 OSS. | Kiểm 144 class, handler và cấu hình runtime. Xem xét lại khi thêm SSE, fragment/streaming view, tích hợp mới hoặc thay đổi image. | VEX `not_affected`, vulnerable code not in execute path | Chủ dự án hoặc người phụ trách bảo mật độc lập với người soạn VEX · Chờ duyệt |
| CVE-2026-91403 · Keycloak · `sha256:500ff883735cee52a02ffc5f018a6fcdb1501d3b9aea2ea2b43ec3fc551abdeb` | Grype Critical trên RPM `java-21-openjdk-headless` `1:21.0.13.1.2-1.2.el9`. [Red Hat CVE](https://access.redhat.com/security/cve/cve-2026-91403/) | RPM `ca-certificates` trong image khớp errata CVE-2026-114406 ở bản `2026.2.92_v9.0.319-90.3.el9_8`. JVM mặc định dùng truststore từ RPM này. | Chỉ áp dụng cho truststore đã kiểm. Kiểm lại effective JVM flags, mount và truststore trước khi đổi image/cấu hình. Custom truststore có thể làm kết luận mất hiệu lực. | Vendor patch đã xác minh, `MITIGATED` cho truststore mặc định | Chủ dự án hoặc người phụ trách bảo mật ghi nhận theo digest · Chờ ghi nhận |

### Spring MVC theo luồng người dùng

JAR RC2 khớp SHA-256 với RC1. Kiểm tra artifact thấy `spring-webmvc-6.2.19.jar`; 144 class ứng dụng không có dấu hiệu `XsltView`, `SseEmitter`, `FragmentsRendering`, `ResponseBodyEmitter`, `text/event-stream` hoặc `ModelAndView`. Test context kiểm 52 handler ứng dụng, đều REST, không có bean XSLT hoặc handler SSE/fragment. Nginx xử lý SPA fallback ở Frontend. Keycloak thực hiện trang đăng nhập. Route đăng ký tenant vô danh trả dữ liệu REST và các API nghiệp vụ của CENTER_ADMIN trả qua handler REST. Test thực tế trên RC2 xác nhận anonymous API 401 cho route được bảo vệ và dùng ba phiên Keycloak PKCE cho CRUD/RBAC/RLS. Cả hai đối tượng đều thiếu đường thực thi thỏa điều kiện Spring trong cấu hình này. 13 test JWT/MVC hỗ trợ kết luận cùng với kiểm JAR và cấu hình. [Kiểm artifact](../evidence/phase8/spring-mvc-artifacts.txt) · [Đối chiếu JAR](../evidence/phase8/rc2/image-inputs.txt) · [Test JWT/MVC](../evidence/phase8/targeted-security-tests.txt) · [Smoke RC2](../evidence/phase8/rc2/integration.txt) · [VEX theo digest](../evidence/phase8/rc2/spring-vex-draft.json) · [Grype Backend](../evidence/phase8/rc2/grype-backend.json)

### Keycloak và giới hạn của scanner

Grype đọc gói OpenJDK từ `/var/lib/rpm/rpmdb.sqlite` và trả finding theo gói JVM. Advisory Red Hat giải thích rằng RHEL RPM OpenJDK dùng kho CA hệ điều hành; bản sửa được giao theo advisory và RPM CA riêng. RPM đúng bản errata đã được xác minh trong image, và `cacerts` trỏ tới `/etc/pki/ca-trust/extracted/java/cacerts`. Finding raw vì phép ghép theo RPM JVM chưa biểu diễn được quan hệ với bản vá trong RPM CA. Hồ sơ giữ severity và dữ liệu scanner nguyên trạng. [Grype Keycloak](../evidence/phase8/rc2/grype-keycloak.json) · [Bằng chứng runtime](../evidence/phase8/keycloak-truststore.txt) · [RHSA-2026:88459](https://access.redhat.com/errata/RHSA-2026:88459) · [RHSB-2026-012](https://access.redhat.com/security/vulnerabilities/RHSB-2026-012)

## Kết luận theo môi trường trong hồ sơ ngày 15/12/2026

| Môi trường | Quyết định |
| --- | --- |
| Internal Private Pilot | AWS PRIVATE PILOT DEPLOYMENT SUCCESS theo biên bản CMP436, phạm vi SSH tunnel của chủ dự án. |
| Restricted External Pilot | BLOCKED. Dự kiến đúng hai chủ trung tâm và chủ dự án, hai tenant độc lập, dữ liệu giả lập. Cần quyết định bảo mật theo digest, domain và cấu hình đã duyệt, triển khai có phép và smoke đường Access/OIDC thật. |
| Public Commercial Production | PRODUCTION READY: NOT APPROVED. Dữ liệu cá nhân thật nằm ngoài phạm vi nghiệm thu này. |

**Sổ quyết định bảo mật** ghi 3 Critical raw, 0 High raw, 0 Critical/High được xác nhận ảnh hưởng thực tế trong phạm vi kiểm, 1 trường hợp có vendor patch, 2 đề xuất `not_affected`, 0 VEX đã duyệt. Hai kết luận Spring chưa được quyết định. Keycloak chờ ghi nhận phạm vi truststore. Một finding raw có thể vẫn xuất hiện sau khi hồ sơ được ký. Khi reviewer từ chối một kết luận hoặc phát hiện đường ảnh hưởng thực tế, giữ BLOCKED và xử lý đúng thành phần bị ảnh hưởng.

Người duyệt ghi tên/vai trò, ngày, CVE, OCI index và quyết định riêng **chấp nhận / trả lại để bổ sung / yêu cầu vá**. Với Keycloak, kèm xác nhận truststore mặc định trong cấu hình phát hành. Nếu đổi Backend digest, đối chiếu lại JAR, cấu hình và đường thực thi trước khi áp dụng VEX mới. Quyết định đạt cho cả ba finding là điều kiện thực hiện lượt cập nhật AWS đã được chủ dự án phê duyệt. Trong lượt đó, kiểm lại JVM flags và mount trên cấu hình dự kiến trước khi mở TCP 443. [Runbook cập nhật AWS](DEPLOYMENT_GUIDE.md)
