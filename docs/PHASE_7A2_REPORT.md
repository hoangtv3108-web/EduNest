# Báo cáo Phase 7A.2

**FULL VM 2GB VALIDATION: PASS trong tải pilot đọc đã đo và lô Excel 250 dòng.** Bài đồng bộ 9.900 dòng và cửa sổ p95 vượt 500 ms ở soak đầu là kết quả FAIL riêng. SSH xác thực được `edunest-pilot`, Ubuntu 24.04.5 x86_64, 2 vCPU và disk 60 GiB. Docker Engine 29.10.1 và Compose v5.8.1 truy cập được qua tài khoản lab. Ubuntu không có marker reboot sau cập nhật. Bundle 850.587.648 byte khớp SHA-256 và đã nạp. Lượt startup đầu thấy Keycloak thoát 127 do CPU mặc định QEMU thiếu x86-64-v2. [Guest](../evidence/phase7a2-full-vm/final-execution/guest-preflight.txt) · [Docker](../evidence/phase7a2-full-vm/final-execution/docker-guest-preflight.txt) · [Chẩn đoán CPU](../evidence/phase7a2-full-vm/final-execution/startup-cpu-compatibility.txt)

**AWS EC2 DEPLOYMENT: BLOCKED.** Ưu tiên đánh giá `t3.small` Singapore, với Lightsail 2 GB làm phương án thay thế. Cần chốt giới hạn lô Excel, 7B cho đúng SKU/credit, 7D và phê duyệt chủ dự án. Windows QEMU chưa mô phỏng CPU credits của EC2. [EC2 guide](AWS_EC2_DEPLOYMENT_GUIDE.md) · [Phase 7A.1](PHASE_7A1_REPORT.md) · [Dự toán](MONTHLY_COST_ESTIMATION.md)

Chủ dự án mở lại cùng VM với `q35,kernel-irqchip=off`, WHPX và `-cpu host`. Đã xác nhận x86-64-v2/v3 trong guest, Docker hoạt động qua SSH và cả năm dịch vụ lên. Cold startup đạt OIDC discovery **HTTP 200** và API không có token **HTTP 401** sau **104 giây**. Caddy chỉ lắng nghe loopback guest ở 18443. [Cấu hình QEMU](../evidence/phase7a2-full-vm/final-execution/qemu-active-command.txt) · [Cold startup](../evidence/phase7a2-full-vm/final-execution/vm-startup-final.log)

## Kiểm tra độc lập

- Hồi quy PostgreSQL/Spring Boot đạt **74 backend**, gồm bài MockMvc kiểm tra lại **21 kịch bản cách ly tenant**. Nhóm SMS Outbox đạt **11 bài** trên DB tổng hợp và test transport, gồm SMS-first, email fallback, retry, UNKNOWN, quotas và chống trùng. Các bài này xác minh hành vi, chưa đo RAM của queue trên VM đầy đủ. [Log backend](../evidence/phase7a2-full-vm/backend-regression.log) · [Bài cách ly](../evidence/phase7a2-full-vm/tenant-isolation.txt)
- Vitest mặc định đạt **44/44** trên host ở lượt bắt đầu trước khi chạy lab Excel. Timeout 5 giây trong 7A.1 xảy ra ở bài dashboard khi hai lab đang chạy. Bài này mock API, tải module dashboard động và cho phép chờ heading tối đa 6 giây trong khi timer toàn bài là 5 giây. Bằng chứng chỉ ra timer của Vitest trong môi trường có tranh chấp tài nguyên. Điều kiện gây timeout chưa được tái hiện có kiểm soát. [Vitest lần này](../evidence/phase7a2-full-vm/frontend-default.log) · [Timeout lịch sử](../evidence/phase7a1-low-memory/preliminary/frontend-tests.log)
- Chuẩn bị artifact amd64 trên laptop và collector dành cho guest. Chưa chuyển artifact vào VM. Toàn bộ thao tác nằm trong máy cục bộ. Chi phí dịch vụ phát sinh **0 VNĐ**.
- Lượt Excel đầu ghi 250 dòng lần thứ hai vì harness tạo lại ZIP cho mỗi lượt gửi. Nghiệp vụ hiện chống lặp bằng SHA-256 theo tenant. Hai file có nội dung sheet giống nhau nhưng byte ZIP khác có thể tạo thêm bản ghi. Harness đã đổi sang gửi lại đúng buffer và tạo ZIP xác định từ template. Với pilot, lưu và gửi lại chính tệp gốc khi thử lại. [Log thất bại](../evidence/phase7a2-full-vm/container-excel/lab.log)

## Excel và backup trong lab Docker Desktop

| Thử nghiệm | Kết quả |
|---|---|
| 250 dòng, 7.296 byte | **PASS**. HTTP 200, nhập và retry cùng byte trong 2,81 giây. Retry tạo 0 học viên |
| 10.001 dòng, 224.110 byte | **PASS** điều kiện từ chối. HTTP 400 với giới hạn 10.000 dòng. Multipart tối đa 2 MiB |
| 9.900 dòng, 221.882 byte, tải nền 10 VU | **FAIL** ở luồng phản hồi. HTTP 504 sau 60,05 giây. Đến cuối cửa sổ 90 giây, DB đã commit đủ 9.900 dòng và biên nhận. Hai tenant có 100 và 10.250 học viên, đúng sau các lượt nhập hợp lệ. Retry file 9.900 dòng sau 504 chưa chạy |
| API nền trong khi nhập 9.900 dòng | 1.799 request, 0 lỗi đọc. Student List p95 **41,97 ms** qua 599 mẫu. Số này tách riêng lỗi 504 của import |
| RAM/CPU cgroup test | Peak nhóm **1.026,91 MiB**, backend **468,48/480 MiB**, peak startup nhóm **732,56 MiB**. Mẫu đang nhập ghi backend **128,03% của một core**, peak backend ước lượng trên cả lượt **168,58%**. 0 OOM, 0 restart, 0 MiB container swap |
| Backup/restore | **PASS ở lớp container**. Backup chạy cùng 10 VU, peak **5,89 MiB**. Restore sang PostgreSQL không có mạng đạt checksum, roles/grants qua RLS readback, hai DB, 9 migration, 16 bảng FORCE RLS, điểm danh, khoản thanh toán và audit. Snapshot queue có 0 event. Rclone Crypt offline round-trip đạt |

HTTP 504 khớp với ngưỡng đọc upstream 60 giây mặc định của Nginx. Frontend còn có timeout 30 giây ở API client. Khi timeout, cần đối soát số lượng và biên nhận trước khi gửi lại tệp gốc. Tạm dùng các lô khoảng 250 dòng, nhập tuần tự ngoài giờ cao điểm và đo lại giới hạn trên VM. [Nginx proxy timeout](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_read_timeout) · [Log Excel](../evidence/phase7a2-full-vm/container-excel-retest/lab.log) · [Restore](../evidence/phase7a2-full-vm/container-excel-retest/restore-independent.log) · [Rclone](../evidence/phase7a2-full-vm/container-excel-retest/crypt.log)

## Kết quả trên QEMU VM

- SSH và Docker **PASS**. Sau khi đổi CPU model, Keycloak và bốn dịch vụ còn lại lên trong 104 giây. Windows xác minh HTML, JS, TLS bằng CA của lab và OIDC issuer qua tunnel loopback. [Startup](../evidence/phase7a2-full-vm/final-execution/vm-startup-final.log) · [TLS](../evidence/phase7a2-full-vm/final-execution/windows-tls-smoke.txt)
- 20 phiên Keycloak độc lập từ sáu danh tính quản lý, giáo viên và phụ huynh. Bậc 2/5/10/20 VU đạt 1.076 request và 0 lỗi, p95 Student List cao nhất 103,22 ms. Lượt đầu soak 10 VU dừng ở phút thứ tư sau một cửa sổ p95 568,95 ms. [Log tải đầy đủ](../evidence/phase7a2-full-vm/final-execution/vm-workload-final.log)
- Excel 250 dòng đạt và retry tạo 0 học viên. Excel 9.900 dòng vượt hạn client, biên nhận còn `NOT_CONFIRMED` tại 185,29 giây. DB sau đó có đủ 9.900 dòng. Lượt tra lại từ client xác nhận `COMMITTED` và gửi lại đúng byte tạo 0 học viên. [Đối soát DB](../evidence/phase7a2-full-vm/final-execution/db-excel-window.txt) · [Biên nhận và retry](../evidence/phase7a2-full-vm/final-execution/soak-resume/vm-workload-final.log)
- Soak chạy lại 30 phút ở 10 VU gồm 3 quản lý, 4 giáo viên và 3 phụ huynh. **35.983 request, 0 lỗi**, Student List **p50/p95/p99 32,49/95,53/155,01 ms**, p95 cửa sổ cao nhất 132,18 ms. Không có OOM, swap-in/out đều 0. RAM toàn guest peak 1.365,43 MiB với ít nhất 602,18 MiB MemAvailable. [Tổng hợp soak](../evidence/phase7a2-full-vm/final-execution/soak-resume/soak-summary.json)
- Chủ động restart backend, Keycloak, PostgreSQL. Thời gian login mới và đọc lại dữ liệu lần lượt **36,193 / 31,245 / 12,164 giây**. Queue giữ nguyên số lượng và logout SSO đạt. [Log phục hồi](../evidence/phase7a2-full-vm/final-execution/soak-resume/vm-workload-final.log)
- Restore snapshot có **2 event UNKNOWN và 2 attempt** vào DB khác với network none. Kiểm chứng cả hai database, quyền, RLS, 9 migration và audit. RTO restore lab **12 giây**. Rclone Crypt offline xác minh checksum sau giải mã. [Restore và crypt](../evidence/phase7a2-full-vm/final-execution/vm-restore-crypt.log)
- Notification **PASS** trong profile test transport trên guest. Chạy 16 bài trên mạng Docker nội bộ với PostgreSQL riêng. Có các ca 100 và 1.000 job, SMS-first, fallback, retry, UNKNOWN, idempotency, tenant/global quota và segment. Peak JVM runner 317,96 MiB và DB test 120,70 MiB. Backend và Keycloak lab tạm dừng trong lượt này, sau đó khởi động lại. [Queue suite](../evidence/phase7a2-full-vm/final-execution/vm-queue-suite.log)
- Trạng thái cuối có đủ năm container chạy, 0 OOM và 0 auto restart trên cấu hình CPU đã sửa. Ubuntu ghi 2 trang swap-out tích lũy trong cả lượt, trong cửa sổ soak không có swap-in/out. Phân vùng root dùng 8,7 GiB theo `df -h`. Chi phí dịch vụ thực tế của phase **0 VNĐ**. [Trạng thái cuối](../evidence/phase7a2-full-vm/final-execution/vm-verified-final-state.txt)

Một lần gọi lại harness chọn nhầm chế độ tạo thêm hai tenant fixture và đã dừng. Đã sửa runner để truyền chế độ rõ ràng và yêu cầu DB trống trước khi seed lần đầu. Tự động xét duyệt từ chối xóa vĩnh viễn các fixture phát sinh khi thiếu phê duyệt riêng. Soak hoàn tất chỉ dùng hai tenant gốc, tương ứng 10.250 và 100 học viên. Hai fixture phụ có tổng 200 học viên và vẫn nằm trong DB lab. [Lượt bị dừng](../evidence/phase7a2-full-vm/final-execution/soak-retest/run-full-vm.log)

[Ma trận workload và sức chứa](PILOT_CAPACITY_REPORT.md) · [Bằng chứng](../evidence/phase7a2-full-vm/)

## Đóng 7A.2 và chuyển sang gate 7D

PASS cho tải đọc pilot và lô Excel 250 dòng đã đo trên VM 2 GiB. Lượt đọc lại đạt 35.983 request, 0 lỗi và Student List p50/p95/p99 32,49/95,53/155,01 ms. Cấu hình QEMU `q35,kernel-irqchip=off`, WHPX và `-cpu host` vẫn là điều kiện phép đo. Lượt đầu vượt 500 ms và giữ trạng thái FAIL của cửa sổ tương ứng. Xem phân tích, bài tải đọc/ghi riêng và gate cloud tại [7D](PHASE_7D_SECURITY_RELEASE_REPORT.md).
