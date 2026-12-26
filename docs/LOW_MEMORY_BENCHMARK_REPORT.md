# Benchmark pilot EduNest 2 GB

**Trạng thái Lightsail 2 GB: BLOCKED.** Phép thử cô lập áp trần 1.600 MiB và 2 CPU cho nhóm ứng dụng. Docker Desktop chạy trong WSL2 với 16.234.720 KiB RAM host Linux. RAM Ubuntu, Docker daemon và kernel nằm ngoài nhóm đo. Phần dự trù 448 MiB cần được đo trong VM 2 GiB riêng trước khi đánh giá cả hệ thống. [Hướng dẫn tái lập](LOW_MEMORY_DEPLOYMENT_GUIDE.md)

## Workload và cách đọc số đo

- Hai trung tâm tổng hợp, mỗi trung tâm có 100 học viên và một tài khoản quản trị đã xác minh riêng trong fixture. Mỗi VU là một vòng lặp request độc lập dùng một trong hai phiên quản trị. Số VU đo tải đồng thời, còn phân bố chủ trung tâm, giáo viên và phụ huynh cần benchmark riêng.
- Mỗi bậc chạy 20 giây với tốc độ tối đa 4, 10, 20 và 20 request/giây tương ứng 2, 5, 10 và 20 VU. Lời gọi gồm học viên trang 10, lớp, dashboard, học phí và lịch sử nhắc phí. Mỗi trang học viên kiểm tra tổng số và tiền tố fixture thuộc đúng tenant. Lỗi tính trên toàn bộ request tải. p95 dùng mẫu Student List thành công theo nearest rank.
- Bộ đo dùng `memory.current` (gồm cache được tính vào cgroup) và `memory.peak`. CPU ước lượng từ delta `usage_usec` theo cửa sổ tối thiểu 10 giây, 100% bằng một core. Timestamp thô có độ phân giải một giây nên số ước lượng gần trần có thể cao hơn 200%. Số peak các dịch vụ có thể xuất hiện ở thời điểm khác nhau. Cache chia sẻ giữa các project trên Docker Desktop có thể được tính bên ngoài cgroup này.
- Loopback TLS dùng CA nội bộ. SMS, SMTP và dispatch thật tắt. Caddy vẫn đóng đường quản trị và endpoint nhạy cảm. Hai phiên dùng authorization code, PKCE S256 và refresh với Keycloak thực. Fixture xác minh email trong DB Keycloak cô lập.
- Lượt chính dùng JAR và bundle mới build trên laptop. API benchmark và OIDC chạy qua HTTPS trên cổng 18444. Bundle lab dùng URL 18443 và được đối chiếu hash. Các kiểm tra UI của lượt này là regression Vitest, còn bài OAuth dùng HTTP trực tiếp qua luồng authorization code.

## Kết quả tải ngắn

| VU | Tải nền | Tổng request | Mẫu học viên | p95 Student List | Lỗi |
|---:|---|---:|---:|---:|---:|
| 2 | Đọc hỗn hợp | 79 | 27 | 59,83 ms | 0 |
| 5 | Đọc hỗn hợp | 199 | 66 | 33,21 ms | 0 |
| 10 | Đọc và backup | 399 | 133 | 60,68 ms | 0 |
| 20 | Đọc hỗn hợp | 399 | 133 | 15,99 ms | 0 |
| 10 | Đọc và nhập Excel | 399 | 132 | 49,06 ms | 0 |

Tổng 1.475 request tải ngắn, không tính luồng startup, đăng nhập, ghi nghiệp vụ hoặc hai request Excel. p95 thấp ở 20 VU là kết quả riêng của cửa sổ ngắn cùng trần 20 request/giây. Đã tạo lớp, ghi danh, điểm danh, tính hóa đơn 150.000 VNĐ, ghi nhận thanh toán và đọc lại trạng thái. Workbook 250 dòng, 7.209 byte, nhập và thử lại cùng file mất tổng 2,41 giây. Lần thử lại tạo 0 học viên.

Backup song song với 10 VU đạt checksum, peak 6,36 MiB cho container backup. Restore vào PostgreSQL riêng 224 MiB, network none, xác minh hai DB, 2 tenant, 200 học viên ở thời điểm snapshot, 9 migration, 16 bảng FORCE RLS, điểm danh, khoản thanh toán, audit và hai danh tính. Runtime role thấy 0 học viên khi thiếu scope và 100 khi có scope. Lượt restore cuối và đối soát mất **3,07 giây**, peak **136,05 MiB** trên đích. Hàng đợi trong snapshot có 0 event. Round-trip Rclone Crypt offline giữ nguyên manifest và checksum, peak quan sát chạm giới hạn 96 MiB ở container riêng. Đo thêm Rclone với tập dữ liệu thực tế trước khi chốt tài nguyên. [Restore](../evidence/phase7a1-low-memory/current/restore.log) · [Rclone](../evidence/phase7a1-low-memory/current/crypt.log)

Tại một mẫu soak, backend dùng khoảng **58,43 MiB heap và 110,89 MiB metaspace**, Keycloak khoảng **74,31 MiB heap và 117,22 MiB metaspace**. RSS PID 1 ở một mẫu khác lần lượt là 333,08 và 370,09 MiB, với 25 và 41 thread. Cgroup PostgreSQL tính khoảng 100 MiB file cache trong ảnh chụp. Mẫu kết nối có 3 phiên Hikari và 3 phiên Keycloak, 0 deadlock và 0 temporary file. Các mẫu chỉ điểm bổ sung cho `memory.peak` trong cả lượt. [HotSpot counters](../evidence/phase7a1-low-memory/current/jvm-heap-snapshot.txt) · [RSS và cache](../evidence/phase7a1-low-memory/current/runtime-snapshot.txt) · [PostgreSQL](../evidence/phase7a1-low-memory/current/db-snapshot.txt)

## Soak 30 phút và tài nguyên

Soak 10 VU hoàn thành **35.984 request**, gồm **11.989 mẫu Student List**, **0 lỗi**. p95 Student List cao nhất theo cửa sổ 2 phút là **60,19 ms**. Refresh và logout qua Keycloak đạt. Nhóm ứng dụng quan sát **0 OOM kill, 0 restart, 0 MiB swap** và PSI memory tổng `some=0`, `full=0`. Kernel báo `memory.max=1.600 MiB`, `cpu.max=2` CPU và 1.027 trong 20.220 chu kỳ có CPU throttle. Tổng block I/O của nhóm là 10.027.008 byte đọc và 112.599.040 byte ghi. Host WSL tại cuối lượt có 4 GiB swap trống. Các số này áp dụng cho lab WSL2.

| Dịch vụ | Idle median MiB | Peak startup MiB | Peak cả lượt MiB | Peak CPU quan sát, % một core |
|---|---:|---:|---:|---:|
| Keycloak | 325,27 | 324,91 | 365,11 | 177,18 |
| Spring Boot | 278,97 | 279,43 | 395,37 | 138,83 |
| PostgreSQL | 126,70 | 131,72 | 147,98 | 37,26 |
| Nginx | 7,69 | 8,19 | 13,41 | 3,67 |
| Caddy | 12,77 | 14,05 | 17,78 | 6,80 |
| Cgroup ứng dụng | **750,80** | **749,78** | **919,72** | ~200, chạm trần 2 CPU |

Backend sẵn sàng trả HTTP 401 cho request chưa xác thực sau **84,54 giây** kể từ lúc yêu cầu Compose khởi động. Tổng RAM toàn host Ubuntu 2 GB chưa có phép đo. [Số liệu tổng hợp](../evidence/phase7a1-low-memory/current/summary.json) · [Log đo](../evidence/phase7a1-low-memory/current/lab.log)

## Các điều kiện còn mở

Tái lập trên VM Ubuntu 24.04 giới hạn toàn hệ thống. Đo RAM khả dụng, PSI, swap in/out, startup, idle và I/O ở cold start, steady state, Excel import gần giới hạn và backup/restore. Dùng nhiều phiên độc lập cho chủ trung tâm, giáo viên và phụ huynh. Đo tải ghi lặp lại cùng backup. Kiểm tra queue có dữ liệu khi scheduler xử lý bằng test transport và kiểm tra các điều kiện release trước khi mở Internet.

[Dữ liệu đo và nhật ký](../evidence/phase7a1-low-memory/) · [Báo cáo Phase 7A.1](PHASE_7A1_REPORT.md)
