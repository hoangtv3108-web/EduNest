# Triển khai EduNest với chi phí thấp

## Phương án pilot sau khi được phê duyệt

**Lightsail Linux 4 GB General Purpose, IPv4, Singapore** là ứng viên chi phí thấp nhất trong các cấu hình có IPv4 đã khảo sát. Gói có 2 vCPU, 80 GB SSD và 4 TB transfer, niêm yết 24 USD/tháng. Dùng một máy Linux Docker Compose, Caddy trên 80/443, giới hạn SSH bằng firewall và giữ PostgreSQL, Nginx, Backend, Keycloak trong mạng nội bộ. Dùng miền sẵn có nếu chủ dự án cấp hai subdomain. Gói 8 GB có 160 GB SSD và 5 TB transfer với 44 USD/tháng, nhưng vẫn là 2 vCPU. EC2 t3a là phương án x86 khi cần EBS/IAM linh hoạt. EC2 t4g giảm chi phí compute và cần xác minh ARM64 cho toàn bộ stack trước khi chọn. [AWS Lightsail](https://aws.amazon.com/lightsail/pricing/) · [Dự toán](MONTHLY_COST_ESTIMATION.md)

Gói IPv6-only là 20 USD/tháng cho 4 GB và 40 USD/tháng cho 8 GB. Chỉ cân nhắc khi đã xác minh khả năng truy cập của khách hàng, DNS/TLS, đường egress đến kho backup và nhà cung cấp được duyệt trên cấu hình IPv6. [Bảng giá IPv6 Lightsail](https://aws.amazon.com/lightsail/pricing/)

## Bài thử giới hạn RAM

| Dịch vụ | Giới hạn | RAM quan sát sau tải | CPU quan sát sau tải |
|---|---:|---:|---:|
| Spring Boot | 768 MiB | 355,8 MiB | 0,38% |
| Keycloak | 1.100 MiB | 524,3 MiB | 0,39% |
| PostgreSQL | 768 MiB | 122,3 MiB | 0,04% |
| Nginx | 128 MiB | 9,47 MiB | 0,00% |
| Caddy | 128 MiB | 17,04 MiB | 0,00% |

Năm container có trần tổng 2.892 MiB, không mở rộng qua swap. Backup tùy chọn có trần 192 MiB, tổng cấu hình 3.084 MiB, còn 1.012 MiB trên host 4 GiB cho Linux và Docker. Trong lab, tất cả container ghi zero OOM và zero restart tại thời điểm đo.

Backend đặt heap tối đa 384 MiB. Native Memory Tracking khi dừng báo khoảng 128 MiB heap committed và 192 MiB native committed ngoài Java Heap. Keycloak đặt heap tối đa 512 MiB, báo khoảng 121 MiB heap committed và 265 MiB native committed ngoài Java Heap ở JVM server. Các số NMT là committed tại thời điểm dừng và khác RSS, mức trần hoặc đỉnh theo thời gian.

PostgreSQL dùng `shared_buffers=128MB`, `work_mem=4MB` mỗi thao tác, cơ sở dữ liệu tổng hợp khoảng 11,45 MB. Khởi động Compose đến gateway và identity sẵn sàng mất 94,61 giây. Bài HTTPS/PKCE có 100 tenant, 10.000 học viên, một tenant được xác thực, 8 VU và 359 request sau warm-up, **p95 45,42 ms**. CPU là ảnh chụp sau tải và dung lượng `df` thuộc filesystem Docker Desktop. Cần đo trên máy Linux 4 GB thực, với 2 vCPU burstable, tải hỗn hợp dài hơn và backup đồng thời trước khi xác nhận sức chứa. [Log đo](../evidence/phase7a/sizing.log)

Lớp cấu hình [Compose 4 GB](../infra/deployment/compose.4gb.yml) chỉ áp dụng khi được chọn cùng Compose production. Kiểm tra cấu hình offline bằng `docker compose --env-file .env.example -f docker-compose.prod.yml -f infra/deployment/compose.4gb.yml config --quiet`. Đặt gói ổ, thời gian giữ log/backup và hạn mức dự kiến trước khi triển khai. Giữ thông báo, scheduler và backup off-host ở trạng thái tắt đến khi duyệt. Host đơn có cùng miền lỗi cho các dịch vụ và cần phương án khôi phục ngoài host.
