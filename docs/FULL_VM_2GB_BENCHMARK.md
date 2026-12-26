# Nghiệm thu EduNest trên Ubuntu VM 2 GiB

**FULL VM 2GB VALIDATION: PASS ở tải pilot đọc đã đo và Excel 250 dòng.** Cấu hình process cho thấy WHPX, `-m 2048`, `-smp 2`, disk QCOW2 và SSH loopback 2222. Lượt đầu chạm p95 568,95 ms trong một cửa sổ sau bài Excel lớn. Lượt tách riêng tải đọc đã hoàn tất 30 phút. [Vận hành VM](LOCAL_VM_OPERATION_GUIDE.md) · [Kiểm kê lịch sử](../evidence/phase7a2-full-vm/virtualization-inventory.txt)

Lượt hợp lệ sau khắc phục dùng `-machine q35,kernel-irqchip=off -accel whpx -cpu host`. Guest báo hỗ trợ x86-64-v2/v3. `kernel-irqchip=off` thay đổi đường xử lý ngắt của VM, có thể ảnh hưởng CPU và độ trễ I/O. Chưa có cặp chạy đối chứng tách tác động của cờ này. Số đo được dùng trong phạm vi VM QEMU hiện tại và chưa quy đổi sang EC2. [QEMU WHPX](https://www.qemu.org/docs/master/system/whpx.html) · [Cấu hình đã đọc](../evidence/phase7a2-full-vm/final-execution/qemu-active-command.txt)

## Chuẩn bị VM thủ công

1. Sau khi chủ dự án duyệt công cụ ảo hóa trên host, dùng Hyper-V hoặc VirtualBox trên máy hỗ trợ. Chọn Ubuntu Server 24.04 LTS amd64 và xác minh SHA-256 ISO. Đặt RAM khởi động cố định **2.048 MiB**, tắt Dynamic Memory hoặc ballooning, đặt **2 vCPU** và đĩa ảo **60 GB**, cài Server không GUI. Lưu ảnh hoặc export cấu hình VM để chứng minh trần RAM và CPU. Hyper-V hiện có lệnh `Set-VMMemory -DynamicMemoryEnabled $false -StartupBytes 2GB` cho VM được chọn. [Microsoft Hyper-V](https://learn.microsoft.com/powershell/module/hyper-v/set-vmmemory) · [VirtualBox](https://docs.oracle.com/en/virtualization/virtualbox/7.2/user/working-with-vms.html) · [Ubuntu và SHA-256](https://releases.ubuntu.com/24.04/)
2. Dùng mạng host-only hoặc NAT có forwarding SSH từ loopback laptop. Tách khỏi môi trường thật và dùng khóa SSH riêng. Thu mẫu Ubuntu idle trước khi chạy Docker. Sau khi cài Docker Engine và Compose plugin **bên trong guest**, ngăn egress từ ứng dụng trong lab và đo Docker idle. [Docker Engine Ubuntu](https://docs.docker.com/engine/install/ubuntu/)
3. Trên laptop và VM, xác minh ID image theo manifest. Dùng `uname -m` trong guest để xác nhận **x86_64** trước khi `docker load`. Truyền tar và file checksum qua SCP, xác minh SSH host key và SHA-256 tại đích. Bộ tar lab dùng URL danh tính loopback phù hợp với hostname thử. Xem [hướng dẫn artifact](LOW_MEMORY_DEPLOYMENT_GUIDE.md).
4. Dùng checkout hoặc gói cấu hình cùng phiên bản, tạo env fixture riêng với bí mật ngẫu nhiên và file quyền 0600. Đặt `APP_DOMAIN=app.phase6.localhost:18443`, `AUTH_DOMAIN=auth.phase6.localhost:18443`, `PILOT_BACKEND_IMAGE=edunest-backend:pilot-2gb-local` và `PILOT_FRONTEND_IMAGE=edunest-frontend:pilot-2gb-local`. Chạy dự án riêng theo lệnh dưới. App gateway chỉ nghe loopback của guest. Trên laptop mở SSH tunnel với `ssh -N -L 127.0.0.1:18443:127.0.0.1:18443 user@vm`. Lấy public CA từ Caddy qua SSH để Node/browser xác thực TLS. Giữ hai transport tắt.

```sh
docker compose --env-file .env.vm-lab -p edunest-phase7a2-vm \
  -f docker-compose.prod.yml -f infra/performance/compose.loopback.yml \
  -f infra/deployment/compose.2gb.yml -f infra/deployment/compose.2gb-vm-lab.yml \
  up -d --no-build --pull never
```

## Đo toàn hệ thống

Chạy collector trong guest cho từng mốc. Ví dụ `sudo sh infra/deployment/collect-vm-2gb.sh ./vm-run cold-start edunest-phase7a2-vm` từ console phụ trước khi khởi động stack. Đặt `VM_SAMPLE_COUNT=30` để thu hữu hạn hoặc kết thúc bằng Ctrl+C. Dùng cùng tên project cho mọi mốc. Collector ghi `environment.txt`, `memory.tsv`, counter host, Docker theo project và kernel OOM. Cần xác nhận quyền đọc kernel journal và không dùng log có credential.

| Mốc | Việc thực hiện |
|---|---|
| ubuntu-idle, docker-idle, app-idle | Thu từng baseline sau khi hệ thống ổn định. Đo tối thiểu 60 giây mỗi mốc |
| cold-start | Boot với 0 swap cho lượt đầu. Bắt đầu trước khi khởi động stack, ghi thời điểm DB healthy, OIDC discovery và backend ready |
| normal, peak, excel, backup | Chạy workload từ laptop. Đánh dấu mốc 2/5/10/20 phiên độc lập, workbook sát giới hạn và backup trùng tải |
| soak | 10 VU đa vai trò ít nhất 30 phút, thêm 60 phút nếu ổn định. Giữ dữ liệu raw theo UTC và theo dõi trend MemAvailable, GC, DB pool, p95 và lỗi xác thực |
| recovery | Ghi thời điểm restart có chủ đích của backend và Keycloak, thời gian phục hồi, login mới, dữ liệu đã commit, queue và audit |

Dùng `MemTotal − MemAvailable` để theo dõi RAM toàn guest và giá trị MemAvailable nhỏ nhất theo từng mốc. Báo thêm page cache, Slab, kernel stack, page tables, RSS daemon và container stats như thông tin phân rã, tránh cộng chúng lần nữa vào RAM toàn VM. `pswpin/pswpout`, I/O, CPU và OOM dùng delta counter đầu/cuối. Đánh giá dự phòng khoảng **200 MiB MemAvailable** trong tải bình thường. Nếu thử swap 1 GiB, chạy riêng và công bố tốc độ swap-in/out, PSI và tác động lên API.

## Phạm vi kiểm chứng

| Hạng mục | Trạng thái full VM |
|---|---|
| Fixed RAM 2.048 MiB, 2 vCPU, disk 60 GiB | Đối chiếu cấu hình process QEMU, `nproc`, `lsblk` và `MemTotal` |
| Ubuntu trước Docker | Một mẫu guest có 1.637 MiB `MemAvailable`. Docker idle có 12 mẫu |
| App idle / startup sau đổi CPU | App idle median dùng 1.062,37 MiB, MemAvailable thấp nhất 895,01 MiB. Startup trong 104 giây, peak RAM dùng 1.065,12 MiB đến lúc sẵn sàng |
| Excel 9.900 dòng | Peak dùng 1.332,32 MiB, MemAvailable thấp nhất 635,29 MiB. Endpoint nhập vượt thời gian chờ. Tra biên nhận sau đó đạt và retry tạo 0 dòng |
| Bậc 2/5/10/20 VU | 1.076 request, 0 lỗi. p95 Student List lần lượt 103,22 / 94,08 / 86,68 / 76,92 ms |
| Backup đồng thời 10 VU | 699 request, 0 lỗi, Student List p95 54,20 ms. Peak container backup 7,42 MiB và 0,659 CPU-giây |
| Soak lại 30 phút | 35.983 request, 0 lỗi, khoảng 20 request/giây. Student List p50/p95/p99 32,49/95,53/155,01 ms. Peak p95 cửa sổ 132,18 ms |
| RAM và CPU trong soak | Dùng peak 1.365,43 MiB, MemAvailable tối thiểu 602,18 MiB. CPU toàn guest trung bình 4,25%, peak quan sát 14,56% |
| Swap, OOM, trend | Swap peak 0,01 MiB với 0 trang swap-in/out trong cửa sổ. OOM 0. Median RAM dùng 1.336,69 MiB trong 5 phút đầu, 1.332,91 MiB trong 5 phút cuối |
| Phục hồi | Sau restart có chủ đích, login và dữ liệu trở lại trong 36,193 giây (backend), 31,245 giây (Keycloak), 12,164 giây (PostgreSQL) |
| Queue và restore | 16/16 bài mock transport trong VM trên mạng nội bộ riêng. Đợt 1.000 job đạt 39,77 job/giây trong fixture. Restore snapshot có queue và audit đạt sau 12 giây. Rclone Crypt offline đạt |

RAM dùng tính bằng MemTotal trừ MemAvailable. Lấy tổng hệ điều hành và container trực tiếp từ guest với MemTotal **1.967,61 MiB**, không cộng thêm số Docker. Mẫu Docker idle dùng median 407,68 MiB. Tại một mẫu soak, backend RSS 469,36 MiB, Keycloak RSS 377,28 MiB, không có VmSwap. PostgreSQL thấy 6 kết nối runtime và 2 kết nối Keycloak, 0 deadlock, 0 temp file. [Raw lượt đầu](../evidence/phase7a2-full-vm/final-execution/vm-evidence-final/) · [RAM theo cửa sổ](../evidence/phase7a2-full-vm/final-execution/window-memory.json) · [JVM và pool](../evidence/phase7a2-full-vm/final-execution/soak-runtime-sample.txt)

Lượt soak hoàn chỉnh dùng 2 tenant gốc, 10.350 học viên tổng hợp sau import, 10 phiên độc lập và không có import đang thực hiện. Bằng chứng phục hồi gồm login mới, kiểm tra số học viên và queue. Chưa thực hiện soak 60 phút, kiểm thử trình duyệt UI đầy đủ hay chạy trên EC2. [Soak 30 phút](../evidence/phase7a2-full-vm/final-execution/soak-resume/soak-summary.json) · [Raw guest](../evidence/phase7a2-full-vm/final-execution/soak-resume/vm-evidence-resume/)

[Kết quả lab độc lập](PHASE_7A2_REPORT.md) · [Ma trận tải](PILOT_CAPACITY_REPORT.md)

## Điều tra cửa sổ p95 568,95 ms

Lượt đầu dừng tại 15:56:00 UTC ngày 08/12/2026 khi cửa sổ thứ hai đạt Student List p95 568,95 ms và p99 1.001,35 ms. Cửa sổ ngay trước đó đạt p95 132,30 ms. Tra cứu PostgreSQL lúc 15:52:03 UTC đã thấy 10.350 học viên và hai biên nhận, với chín JDBC session idle. Tệp 9.900 dòng vẫn xuất hiện trong chuỗi thời gian, song dữ liệu xác nhận việc commit xuất hiện trước cửa sổ lỗi.

| Bằng chứng | Cửa sổ trước | Cửa sổ lỗi |
| --- | ---: | ---: |
| CPU guest active trung bình | 6,05% | 9,20% |
| iowait guest | 0,22% | 0,58% |
| Đọc vda | 0,28 MiB | 249,81 MiB |
| Major page faults | 5 | 2.898 |
| Swap in/out và OOM | 0 | 0 |

Dữ liệu cho thấy hoạt động đọc và major faults tăng mạnh cùng cửa sổ trễ. Cụm số liệu chưa gắn I/O với tiến trình hoặc request cụ thể. JStat là một mẫu tích lũy (backend sáu full GC, tổng full-GC 1,429 giây), không có timestamp từng pause. Ảnh pool sau cửa sổ cho thấy sáu kết nối backend idle, trạng thái tại thời điểm lỗi chưa biết. Log không có lỗi HTTP, song thiếu timing refresh và truy dấu lock/SQL theo request. Chưa có series đo scheduler hay WHPX host trong cửa sổ lỗi. `kernel-irqchip=off` có thể tăng overhead xử lý ngắt và biến thiên của phép đo, chưa có A/B để lượng hóa. Nguyên nhân gốc **UNKNOWN**. Ngưỡng p95 vẫn là 500 ms.

[Bằng chứng lượt đầu](../evidence/phase7a2-full-vm/final-execution/vm-workload-final.log) · [Đối chiếu bộ đếm](../evidence/phase7d-pre-cloud/historical-soak-window-comparison.json) · [Retest gốc](../evidence/phase7a2-full-vm/final-execution/soak-resume/)

## Soak đọc/ghi 7D trên release mới

**FAIL p95.** Lượt chạy hoàn thành 15 cửa sổ, mỗi cửa sổ 120 giây, với 10 phiên trên đúng hai tenant gốc. Cơ cấu là ba Center Admin, bốn Teacher và ba Parent. Runner ghi 34.266 lượt đọc theo lịch, 30 cập nhật điểm danh và 30 thanh toán có xác minh lại. Các endpoint được đo ghi 34.419 phản hồi HTTP, toàn bộ là 200 hoặc 204, với 0 lỗi assertion. Hai kịch bản thêm đều hoàn tất, Excel ở cửa sổ 4 và backup ở cửa sổ 9.

| Chỉ số | Kết quả |
| --- | ---: |
| Student List p50 / p95 / p99 | 44,20 / 655,77 / 1.490,35 ms |
| Student List p95 cao nhất theo cửa sổ | 1.528,35 ms |
| Cửa sổ vượt 500 ms | 6/15 |
| Số mẫu Student List | 3.381 |
| RAM guest peak / `MemAvailable` thấp nhất | 1.234,88 / 732,73 MiB |
| Guest CPU trung bình / đỉnh quan sát | 11,64% / 86,21% |
| Swap-in / swap-out | 0 / 205 pages, swap đã dùng cao nhất 1,01 MiB |
| OOM / restart không dự kiến | 0 / 0 |
| p95 cửa sổ Excel / backup | 220,91 / 161,91 ms |

RAM và CPU tính trên toàn bộ sampler `soak`, gồm setup phiên và chuyển cửa sổ. Máy Windows có regression, tải dữ liệu CVE hoặc quét image trong một phần thời gian đầu. Các cửa sổ cuối giảm còn khoảng 84–162 ms sau khi khối công việc trên host kết thúc. Thiếu đối chứng host rảnh và timing đồng bộ để quy nguyên nhân. WHPX và `kernel-irqchip=off` là điều kiện đo, nên cần phép đo trên hạ tầng đích khi được duyệt.

Các endpoint có p95 từ 500 ms trở lên gồm `GET /api/hoc-vien` 655,71 ms, đọc điểm danh 541,09 ms, tổng quan 525,58 ms, ghi điểm danh 2.247,92 ms, tính học phí 1.945,78 ms và xác nhận thanh toán 876,02 ms. Endpoint ghi có 30 mẫu mỗi loại. Đối soát DB xác nhận 30 audit sửa điểm danh, 30 hóa đơn duy nhất đã thanh toán và 0 event trùng khóa nghiệp vụ queue. Lượt tải đọc lịch sử queue, còn xử lý thông báo dùng test transport riêng. API cập nhật hồ sơ học viên **NOT VERIFIED** vì controller hiện chưa có endpoint cập nhật. 10 VU là 10 phiên mô phỏng trong phạm vi lab này.

[Tổng hợp RAM, CPU và endpoint](../evidence/phase7d-pre-cloud/mixed-verified-summary.json) · [Log cửa sổ](../evidence/phase7d-pre-cloud/mixed/vm-workload-final.log) · [Đối soát dữ liệu](../evidence/phase7d-pre-cloud/mixed-integrity-verified.txt) · [Snapshot và restore](../evidence/phase7d-pre-cloud/mixed-backup-restore.log)

## Cập nhật remediation 7D

Sau remediation, Student List phần lấy trang mặc định giảm 137,667 → 1,719 ms theo EXPLAIN ANALYZE dưới RLS. p95 HTTP sau thay đổi vẫn NOT VERIFIED. [Điều tra](PERFORMANCE_ROOT_CAUSE_REPORT.md) · [Benchmark kiểm soát](CONTROLLED_MIXED_WORKLOAD_REPORT.md)
