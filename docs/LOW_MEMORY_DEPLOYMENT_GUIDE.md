# Hướng dẫn pilot EduNest trên Lightsail 2 GB

Mục tiêu pilot là một máy Ubuntu 24.04 LTS tại Singapore với 2 vCPU và 2 GiB RAM. Ưu tiên đánh giá EC2 `t3.small` amd64 với gp3 dự kiến 30 GiB, và so sánh Lightsail 2 GB. Cả hai dùng chung Compose 2 GB. [EC2 deployment](AWS_EC2_DEPLOYMENT_GUIDE.md) · [Vận hành VM](LOCAL_VM_OPERATION_GUIDE.md) · [Báo cáo benchmark](LOW_MEMORY_BENCHMARK_REPORT.md)

## Profile và ngân sách RAM

| Thành phần | Trần MiB | Cấu hình thử |
|---|---:|---|
| Keycloak | 800 | Keycloak 24.0.5, heap 96–320 MiB, pool DB 2–8, tối đa 24 HTTP thread, image build trước với PostgreSQL |
| Spring Boot | 480 | Heap 96–224 MiB, Hikari 2–6, Tomcat 3–24 thread, scheduler một luồng |
| PostgreSQL | 224 | 40 MiB shared buffers, 2 MiB work mem mỗi toán tử, 24 MiB maintenance, autovacuum 16 MiB mỗi worker, 24 kết nối tối đa |
| Nginx + Caddy | 96 | 48 MiB mỗi dịch vụ |
| Ubuntu, Docker và dự phòng | 448 | Ngân sách thiết kế cần đo từ host. Backup tùy chọn 96 MiB chạy từ phần còn trống |

Cấu hình runtime giữ health, proxy, realm, theme, PKCE, kiểm tra JWT audience, FORCE RLS, vai trò DB, Flyway, audit và scheduler. Profile kế thừa các cờ bật/tắt kênh gửi. Dùng cờ tắt và quyền giả trong lab. Giữ cache Infinispan mặc định cho một node. Spring giữ `open-in-view: false`, DTO projection học phí và phân trang học viên. Apache POI hiện đưa workbook vào heap và một số export giữ cả mảng byte. Giới hạn upload 2 MB chỉ đo kích thước nén. Dùng workbook gần ngưỡng và đo cả tải đồng thời trước khi xác định sức chứa. Theo dõi log xoay vòng theo chính sách Docker và dung lượng host. Các thay đổi chỉ nằm trong overlay và image Keycloak riêng. [Keycloak 24.0.5 containers](https://github.com/keycloak/keycloak/blob/24.0.5/docs/guides/server/containers.adoc) · [Keycloak 24.0.5 JVM](https://www.keycloak.org/docs/24.0.5/upgrading/)

Giữ số kết nối tối đa cộng gộp của Keycloak và backend ở 14. Các kết nối còn lại phục vụ quản trị, Flyway và backup, sau khi trừ kết nối PostgreSQL dành riêng cho superuser. Theo dõi connection waits, truy vấn dùng temporary files, autovacuum và trang học viên dưới tải. `work_mem` áp dụng theo toán tử và có thể nhân lên trong một truy vấn. Cgroup bao gồm cả heap Java, native, cache, shared buffers, worker, ngăn xếp thread và chi phí kernel tính cho container.

## Build trên laptop và chuyển qua SSH

Đặt `AUTH_DOMAIN` trong env build frontend theo hostname thật đã duyệt. Lấy platform dự kiến từ blueprint và xác minh `uname -m` sau khi được cấp máy. Ví dụ dưới đây giả định máy đích là `linux/amd64`. Chốt digest của base image và phiên bản release trước khi công khai.

```sh
docker buildx build --platform linux/amd64 --load -t edunest-backend:pilot-2gb backend
docker buildx build --platform linux/amd64 --load --build-arg NGINX_MODE=prod \
  --build-arg VITE_KEYCLOAK_URL=https://AUTH_HOST -t edunest-frontend:pilot-2gb frontend
docker buildx build --platform linux/amd64 --load -f infra/deployment/keycloak-pilot.Dockerfile \
  -t edunest-keycloak:pilot-2gb infra/deployment
docker image inspect --format '{{.Id}} {{.Os}}/{{.Architecture}}' \
  edunest-backend:pilot-2gb edunest-frontend:pilot-2gb edunest-keycloak:pilot-2gb postgres:18 caddy:2
docker save -o edunest-pilot.tar edunest-backend:pilot-2gb edunest-frontend:pilot-2gb \
  edunest-keycloak:pilot-2gb postgres:18 caddy:2
```

Xác minh PostgreSQL và Caddy cũng có đúng platform. Tạo SHA-256 cho tar, chuyển qua SSH/SCP với host key đã đối chiếu, xác minh hash và `docker load -i edunest-pilot.tar`. Chuyển manifest, init scripts, theme và cấu hình proxy từ cùng revision. Dùng file env riêng có quyền đọc hạn chế. Dùng `docker compose -f docker-compose.prod.yml -f infra/deployment/compose.2gb.yml up -d --no-build --pull never`. Khi peak startup cao, khởi động PostgreSQL trước, đợi healthy, khởi động Keycloak và đợi OIDC discovery, rồi khởi động backend và gateway.

## Đo trên host trước khi duyệt

- Bộ image cho lab 7A.2 nằm trong `backups/phase7a2/edunest-amd64.tar`. Gửi tar và `image-bundle.sha256` qua SCP, chạy `sha256sum -c image-bundle.sha256` tại guest trước khi load. Bundle dùng URL loopback. Build lại frontend cho hostname thật khi chốt release. [Checksum và danh sách image](../evidence/phase7a2-full-vm/)
- Phase 7A.2 dùng guest Ubuntu độc lập, overlay `compose.2gb-vm-lab.yml` và collector `collect-vm-2gb.sh`. Dùng bundle image amd64 đã kiểm checksum để chuyển qua SSH. Khi VM sử dụng kiến trúc khác, build lại trên laptop cho đúng platform. [Thiết lập VM và đo](FULL_VM_2GB_BENCHMARK.md) · [Bằng chứng artifact](../evidence/phase7a2-full-vm/)
- Lab Windows dùng Docker Desktop Linux cgroup v2 với driver cgroupfs, PowerShell 7, Node và Python cục bộ. Tag image fixture `edunest-backend:pilot-2gb-local` và `edunest-frontend:pilot-2gb-local` từ laptop. Dùng `pwsh -NoProfile -File infra/deployment/run-2gb-lab.ps1` cho cold boot, 2/5/10/20 VU, soak và restore. Runner dùng volume tổng hợp riêng, HTTPS chỉ loopback, profile lab và CA tạm. Mặc định frontend fixture build với `https://auth.phase6.localhost:18443`. Khi đổi cổng và kiểm tra bằng trình duyệt, build lại URL tương ứng.
- Dùng VM Ubuntu 24.04 với 2 GiB RAM và 2 vCPU, gồm kernel, Docker và workload tạo tải chạy từ ngoài VM. Ghi `/proc/meminfo`, `vmstat 2`, `/proc/pressure/memory`, `/proc/pressure/io`, `docker stats`, cgroup `memory.peak` và nhật ký OOM. Ghi peak RAM/CPU, cache, startup, disk I/O, restarts, headroom và p95. Giữ log đã lọc bí mật.
- Thử không swap trước. Có thể lặp với 1 GiB swap nền ở OS để xem hành vi trong đột biến. Overlay cấm swap cho các container. Kiểm tra `swapon --show`, `vmstat` cột `si/so`, PSI và log kernel. Đánh trượt khi cần swap liên tục để duy trì tải. Điều chỉnh giới hạn chỉ sau khi có số đo, rồi chạy lại cả cold start và soak.
- Giữ backup/restore cô lập. Đo pg_dump, pg_restore, Rclone Crypt, kích thước và I/O. Đặt lịch backup ngoài cao điểm sau khi kiểm chứng một lần chạy chồng tải. Khôi phục vào DB hoặc VM khác để xác minh roles, grants, migrations, queue, RLS và checksum. Duy trì bản sao độc lập trên thiết bị chủ dự án. [Quy trình backup](BACKUP_RECOVERY_GUIDE.md)
- Nếu 2 GB chưa đạt, giữ nguyên chức năng và bảo mật. Dùng demo cục bộ hoặc đánh giá lại profile 4 GB khi tài khoản cho phép, có credit và chủ dự án duyệt. Khi đổi profile trên dữ liệu có thật, chốt backup và digest của cặp image đã thử cùng schema trước khi rollback.

## Release Excel 7D và vận hành

Mặc định `PILOT_EXCEL_MAX_DATA_ROWS=250` trong profile 2 GiB. Kiểm tra `GET /api/hoc-vien/excel/limits` với Center Admin sau triển khai. Profile 4 GiB giữ mặc định backend 10.000. Build AMD64 ngoài VM, kiểm checksum trước `docker load` và kiểm image/tag sau khởi động. Dùng lại overlay, tag ứng dụng cũ trong lab nếu cần rollback. [Chính sách pilot và rollback](PILOT_OPERATION_POLICY.md) · [Checksum](../evidence/phase7d-pre-cloud/release-tar-sha256.txt)

## Cập nhật remediation 7D

Bộ vận hành 2 GiB dùng overlay [production 2 GiB](../infra/deployment/compose.2gb-production.yml) và image được duyệt. Giữ nguyên VM 2 GiB cho phép đo tiếp theo. [Vận hành](PRODUCTION_OPERATIONS_GUIDE.md)
