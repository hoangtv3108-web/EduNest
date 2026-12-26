# Phase 8 — Kế hoạch pilot với hai chủ trung tâm

Tham chiếu hiện hành gồm [Hồ sơ nghiệm thu cuối](PHASE_8_FINAL_SECURITY_ACCEPTANCE.md), [Runbook truy cập và cập nhật AWS](PHASE_8_EXTERNAL_ACCESS_RUNBOOK.md) và [Onboarding với dữ liệu giả lập](PHASE_8_PILOT_ONBOARDING.md). Chỉ Frontend cần build lại theo hostname đã duyệt; Backend RC2 dùng issuer qua environment và giữ JWK URI nội bộ.

**Ngày 15/12/2026. Restricted External Pilot: BLOCKED.** RC2 AMD64 đã build, export và smoke thành công ở local. Bộ năm image còn 3 Critical raw và 0 High. Hai VEX Spring chờ duyệt, Keycloak có bằng chứng truststore theo digest. AWS vẫn phục vụ Private Pilot CMP436 qua SSH tunnel. Hai chủ trung tâm chỉ nhận quyền sau khi chủ dự án duyệt bộ image và đường truy cập. [Báo cáo RC2](PHASE_8_RC2_SECURITY_REMEDIATION.md)

## Truy cập và chi phí

| Phương án | Điều kiện và đánh đổi |
| --- | --- |
| Cloudflare Tunnel + Zero Trust Access | Ưu tiên nếu đã có domain quản lý trên Cloudflare. Access Free hỗ trợ tối đa 50 người dùng trong phạm vi gói, đủ cho hai chủ trung tâm và chủ dự án. Published app cần domain trên Cloudflare. Truy cập trên browser mobile/laptop, connector đi outbound và ingress EC2 giữ loopback. Thiết lập allowlist đúng ba danh tính trên cả hostname app và auth. Chi phí tên miền tùy trường hợp. [Ingress](https://developers.cloudflare.com/tunnel/get-started/) · [Gói Free](https://www.cloudflare.com/plans/zero-trust-services/) |
| Tailscale Private Network | Personal hỗ trợ 6 user và dành cho mục đích cá nhân. Việc pilot cho cơ sở kinh doanh cần đối chiếu điều kiện gói, quyền tài khoản giáo dục hoặc ngân sách trước khi coi là miễn phí. Cài client trên thiết bị. Serve có HTTPS với DNS tailnet, không cần mua domain riêng. Cần thiết kế hostname/routing tương thích cả app và Keycloak, giới hạn ACL đúng ba danh tính. [Gói](https://tailscale.com/docs/account/manage-plans/free-plans-discounts) · [Serve](https://tailscale.com/docs/features/tailscale-serve?q=serve) |
| WireGuard | Phần mềm dùng miễn phí, cần client và quản lý khóa riêng từng thiết bị, DNS/TLS cùng port UDP cho VPN nếu server nhận kết nối trực tiếp. Độ khó onboarding cao hơn. Có thể giữ HTTP/HTTPS chỉ trong VPN. [Cấu hình và peer](https://www.wireguard.com/quickstart/) · [Các client](https://www.wireguard.com/install/) |

Thử Cloudflare Access trước nếu có domain đủ điều kiện và được duyệt. Nếu chưa có domain, cân nhắc Tailscale khi gói phù hợp mục đích pilot, hoặc dùng WireGuard với lịch hỗ trợ cài đặt. Mọi phương án cần đo CPU/RAM trên 2 GiB khi có thêm connector, xác nhận quyền truy cập ứng dụng và OIDC issuer, S256, redirect URI, logout, refresh, JWT audience và truy cập bị từ chối cho danh tính ngoài allowlist. Giữ TLS xác thực trên đường tới origin. Không dùng Quick Tunnel công khai, không chia sẻ SSH private key và giữ HTTP/HTTPS trực tiếp trên EC2 đóng. [Giới hạn Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

## Cổng trước khi cấp quyền

### Thiết kế Cloudflare Tunnel và Access

1. Dùng hai hostname dưới một domain đã quản lý trên Cloudflare, ví dụ `app.<domain>` và `auth.<domain>`. Bật Access cho cả hai hostname với allowlist email chính xác của chủ dự án và hai chủ trung tâm. Buộc đăng nhập bằng IdP được phê duyệt, giới hạn thời gian phiên và diễn tập thu hồi cả phiên Access lẫn Keycloak. Tài khoản Keycloak mỗi trung tâm vẫn thuộc tenant riêng. [Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/)
2. Connector chỉ mở kết nối outbound, chuyển cả hai hostname đến Caddy thông qua HTTPS trên loopback. Xác thực TLS origin bằng `caPool` và `originServerName` tương ứng từng route. Kiểm Access JWT, issuer và audience theo từng hostname tại connector. Giữ private origin và giữ đường SSH tunnel hiện tại cho vận hành. Máy người dùng kết nối HTTPS qua Cloudflare bằng trình duyệt laptop hoặc điện thoại. [Thông số origin](https://developers.cloudflare.com/tunnel/reference/origin-parameters/)
3. Chốt hostname trước khi build bản phát hành. Frontend RC2 dùng issuer nội bộ `https://auth.edunest.test`. Với hai hostname mới, đồng bộ URL public Keycloak, JWT issuer của Backend, proxy headers, Keycloak redirect/logout URI chính xác, Web Origins và audience. Frontend phải build lại một lần sau khi chốt cấu hình. Access cookie cần được cấp cho cả hai hostname. Kiểm đường SPA đổi code và refresh token cross-origin trong browser. `fetch` token hiện dùng mặc định same-origin cho credentials. Nếu giữ hai origin, thử `credentials: 'include'` với token endpoint, CORS chỉ cho app origin chính xác và cấu hình riêng preflight `OPTIONS` để request thật vẫn qua Access. Kiểm thêm S256, discovery, refresh, logout và lỗi khi Access session hết hạn. [Access cookie và CORS](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/cors/)
4. Đo RSS connector, CPU, RAM khả dụng và OOM/restart trước và trong smoke có tải nhẹ trên giới hạn 2 GiB. Xác nhận đăng nhập từ desktop và mobile, từ chối danh tính ngoài allowlist và thu hồi truy cập. Giữ Security Group giới hạn SSH theo IP /32 và không mở inbound HTTP/HTTPS. Gói Free có giới hạn 50 người, còn chi phí domain tùy quyền sở hữu và nhà đăng ký. Domain, Tunnel và Access đang ở bước thiết kế. [Tunnel](https://developers.cloudflare.com/tunnel/get-started/) · [Gói Free](https://www.cloudflare.com/plans/zero-trust-services/)

### Trình tự phê duyệt

1. Kế thừa Phase 8A đã đạt. Chốt lịch backup, retention và người giữ khóa. Ngay trước migration, xác minh giải mã backup mới trên máy khôi phục đã cấp quyền.
2. Duyệt VEX Backend RC2 và ghi nhận bản vá truststore Keycloak theo digest. Chốt domain và đường token exchange rồi build Frontend theo hostname đã duyệt. Ghi revision, OCI labels, digest, SHA-256 và quét image thay đổi.
3. Kế thừa kết quả CRUD, RLS, migration từ RC2 và Phase 8A. Kiểm có mục tiêu overlay/realm/Access và đường rollback của release cuối. Chọn cửa sổ cập nhật sau khi release được duyệt và chỉ cấu hình connector, domain hoặc cấp truy cập sau phê duyệt riêng.
4. Cấp mỗi chủ trung tâm một tenant/tài khoản riêng. Trước khi nhập dữ liệu thật, thống nhất dữ liệu được phép thu, mục đích, quyền truy cập, lịch lưu giữ và cách tiếp nhận phản hồi. Mở cho đúng hai chủ Pilot và chủ dự án, với ngày kết thúc pilot, quy trình thu hồi quyền và tiêu chí phản hồi.

[Backup và restore](PHASE_8A_AWS_BACKUP_RECOVERY_REPORT.md) · [Security gate và rollback](PHASE_8B_PILOT_SECURITY_READINESS.md)
