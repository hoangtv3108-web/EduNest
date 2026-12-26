# Báo cáo EduNest Phase 6

## Kết quả chính

| Kiểm tra | Trạng thái | Bằng chứng |
|---|---|---|
| API học viên C, RLS và Keycloak | PASS | p95 **18,61 ms**, 479 request, 5 VU, trang 10, 4 tài khoản thuộc 4 tenant trên dataset 100 tenant và 10.000 học viên |
| Tải đọc hỗn hợp | PASS | 477 request sau phân trang, p95 học viên 51,05 ms, 0 lỗi |
| Đồng thời và soak ngắn | PASS | 479 request ở 15 VU và 2.159 request trong 90 giây, 0 lỗi |
| Ghi đồng thời bốn tenant | PASS | Conflict version điểm danh, một audit thanh toán, 20 hóa đơn mới và queue giữ nguyên sau tải |
| Stress gateway | PASS | 5 HTTP 429, dừng tại giới hạn an toàn. Chưa xác định trần backend |
| Đối chứng RLS | PASS | Khoảng +5% latency trung bình và −4% throughput SQL qua hai lượt mỗi cấu hình. p95 biến thiên |
| Notification Queue | PASS | 100 và 1.000 job, đúng một attempt/event qua transport giả. Little’s Law steady state chưa đủ điều kiện |
| Backup, DR, RLS sau restore | PASS | Hai database và roles, fingerprint và 21/21 kiểm tra tenant. Restore dữ liệu 6,27 giây, cả drill 184,94 giây |
| Hồi quy | PASS | 73 backend, 44 frontend, TypeScript, JAR và Vite |
| WCAG 2.2 AA và điểm danh với người thật | BLOCKED một phần | Hồi quy giao diện và 32 kiểm tra responsive đã chạy. Điểm danh tự động 0,967 giây cho fixture một học viên. Chưa có ít nhất 3 người dùng thật |
| Build image production | PASS | Docker Engine 29.9.2 build thành công hai Dockerfile và tải image vào daemon cục bộ |
| Smoke container, TLS loopback và restart | PASS | Hai image production chạy qua Caddy, Nginx, Keycloak và PostgreSQL. TLS được kiểm tra bằng CA nội bộ. Discovery phục hồi sau 35,13 giây và đăng nhập lại thành công sau restart backend |

## Từ baseline đến thay đổi

Baseline `3503d83` kèm working tree Phase 1–5 cho thấy API học viên tải hết học viên và phụ huynh. Vite đã có chia route, còn Recharts nằm cùng chunk dashboard. Danh sách học phí tra cứu từng quan hệ theo từng hóa đơn. Thay đổi dùng một truy vấn DTO cho học phí, trang server 10 dòng cho học viên, tìm kiếm POST để giữ nội dung khỏi URL, tải biểu đồ theo nhu cầu và bổ sung log scheduler. Hợp đồng cũ của API học viên dành cho caller chưa khai báo trang vẫn có kiểm thử. Chưa thêm index, cache dùng chung hoặc hạ tầng dịch vụ mới.

Baseline hỗn hợp ghi p95 học viên 721,29 ms và body 21.693 byte. Lượt sau phân trang ghi 51,05 ms và 2.202 byte. Mức tải nền khác nhau giữa hai lượt, vì vậy kích thước body là phần so sánh trực tiếp nhất. Dashboard giảm từ chunk 106,46 kB gzip ban đầu xuống 3,47 kB khi không có dữ liệu biểu đồ. Lượt sau khi restore đã sử dụng projection học phí và ghi nhận p95 học phí 54,85 ms với 39 mẫu trên fixture đã phục hồi. [Bảng trước/sau](PERFORMANCE_AUDIT.md) · [Mẫu HTTP sau restore](../evidence/phase6-performance/http-restored-mixed.json)

Git giữ các thay đổi Phase trước. Các phần thay đổi chính gồm controller và service trang học viên, repository và service học phí, scheduler, bài kiểm thử PostgreSQL/Spring, components học viên/dashboard, API client, Nginx access log, Compose backup profile, script backup và bộ script benchmark/restore.

## Điều kiện còn mở trước Phase 7

- Xác nhận tài nguyên, domain, backup ngoài host, lịch và RPO/RTO vận hành. Mục tiêu đề xuất là RPO 24 giờ và RTO 60 phút. Số đo DR hiện tại là lab cùng máy. TLS tên miền thật và cấp chứng chỉ công cộng chưa được kiểm chứng.
- JAR cuối có jackson-core và jackson-databind 2.21.4, commons-lang3 3.17.0 và log4j-api 2.24.3. Keycloak giữ 24.0.5. Tái quét các tọa độ và image khi chốt release, thử bản Spring Boot BOM tương thích cho Maven và diễn tập schema/realm migration của Keycloak trên bản sao. Kiểm tra lại audience trên realm đang vận hành và đối soát khóa ngoại lịch sử trước khi validate. [Kiểm toán Phase 4](SECURITY_AUDIT_REPORT.md) · [Advisory Keycloak](https://github.com/keycloak/keycloak/security/advisories)
- Chủ dự án cần duyệt quy tắc tài chính còn mở, thử người thật, nhà cung cấp SMS, Brandname, credentials và ngân sách smoke trước khi bật chức năng gửi. [Quy tắc chờ duyệt](BUSINESS_RULES_PENDING.md) · [Phase 5](PHASE_5_REPORT.md)
- Cần benchmark p95 tải ghi HTTP, peak của nhiều vai trò kèm scheduler, noisy-neighbor, soak dài và kiểm thử failure đang có request. Rà soát bàn phím, focus, contrast và nhãn trên các tình huống trợ năng đầy đủ trước nghiệm thu.

Protocol điểm danh với người dùng thật dùng cùng lớp tổng hợp có sĩ số đại diện và thiết bị thường dùng. Bấm giờ từ lúc mở danh sách buổi học đến khi thấy xác nhận lưu. Mỗi người tự chọn buổi, đánh dấu ngoại lệ và lưu. Ghi sĩ số, thiết bị, tổng thời gian, lỗi thao tác và kết quả lưu. Đối chiếu mục tiêu tối đa 2 phút cho ít nhất 3 người và công bố từng phép đo.

## Tài liệu và bằng chứng

- [Kiểm toán hiệu năng](PERFORMANCE_AUDIT.md) · [Tải HTTP](LOAD_TEST_REPORT.md) · [PostgreSQL](DATABASE_OPTIMIZATION_REPORT.md) · [Đối chứng RLS](RLS_PERFORMANCE_EXPERIMENT.md)
- [Hàng đợi](NOTIFICATION_QUEUE_BENCHMARK.md) · [Backup và recovery](BACKUP_RECOVERY_GUIDE.md) · [Kết quả DR](DISASTER_RECOVERY_TEST_REPORT.md)
- [Monitoring](MONITORING_GUIDE.md) · [Runbook](OPERATIONAL_RUNBOOK.md) · [Sức chứa](CAPACITY_PLANNING.md)
- [Bằng chứng Phase 6](../evidence/phase6-performance/) · [Script](../infra/performance/)
- [Build backend](../evidence/phase6-performance/docker-build-backend.log) · [Build frontend](../evidence/phase6-performance/docker-build-frontend.log) · [Kiểm tra Caddyfile](../evidence/phase6-performance/caddy-config-check.txt) · [Smoke Docker](../evidence/phase6-performance/docker-smoke-production-images.log)
