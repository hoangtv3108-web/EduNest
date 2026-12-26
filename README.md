# EduNest Signature V17

EduNest là ứng dụng web SaaS quản lý học viên, lớp học và học phí cho trung tâm giáo dục nhỏ. Một hệ thống phục vụ nhiều trung tâm, với phân quyền theo vai trò tại API và cách ly dữ liệu theo dòng ở PostgreSQL.

**[Mở EduNest trên AWS](https://edunest-app.duckdns.org)** · [Sơ đồ và thiết kế](docs/design/diagrams/README.md) · [Bằng chứng phát hành](evidence/signature-public/README.md)

![EduNest Signature, dashboard trên dữ liệu demo](docs/img/signature-dashboard-demo.png)

*Ảnh chụp ứng dụng chạy local với dữ liệu giả lập.*

## Chức năng

| Vai trò | Công việc |
| --- | --- |
| Quản trị | Quản lý tài khoản, hồ sơ, nhập Excel, giáo viên, lớp, ghi danh, lịch định kỳ, hủy buổi và học bù |
| Quản trị tài chính | Phát hành hóa đơn theo kỳ, thu từng phần, miễn giảm, hoàn tiền, in phiếu thu, khóa sổ và theo dõi công nợ |
| Giáo viên | Xem lịch và điểm danh trong phạm vi được phân công |
| Phụ huynh | Theo dõi lịch, điểm danh và học phí của học viên được liên kết |

Hệ thống có báo cáo cuối tháng, nhật ký kiểm toán và outbox nhắc học phí. SMS thật và nhắc phí tự động đang tắt trên bản triển khai hiện tại.

## Kiến trúc và công nghệ

```mermaid
flowchart LR
  U[Trình duyệt]
  C[Caddy]
  W[Nginx và React SPA]
  A[Spring Boot REST API]
  K[Keycloak]
  P[(PostgreSQL)]
  U -->|HTTPS| C
  C -->|App HTTPS hostname| W
  C -->|Auth HTTPS hostname| K
  W -->|API| A
  A -->|JDBC và RLS| P
  K -->|Database định danh| P
  A -->|JWK và quản lý danh tính| K
```

Frontend dùng React 18, TypeScript và Vite. Backend dùng Java 21 và Spring Boot 3.5. PostgreSQL 18 chứa hai database logic cho ứng dụng và Keycloak, với migration ứng dụng từ Flyway V1 đến V17. Keycloak cung cấp OpenID Connect với Authorization Code và PKCE. Docker Compose điều phối dịch vụ. Trong production, Caddy phục vụ HTTPS, và SSH/SCP quản trị chạy qua AWS Systems Manager.

## Chạy local

Cần Git, Docker Compose v2 và OpenSSL. Trên Windows, chạy các lệnh tạo chứng chỉ trong Git Bash.

```bash
git clone https://github.com/hoangtv3108-web/EduNest.git
cd EduNest
mkdir -p certs
openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout certs/edunest.key -out certs/edunest.crt \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost"
docker compose up -d --build
docker compose ps
curl http://localhost:8080/api/hello
```

Mở [ứng dụng local](https://localhost:3443) và đăng ký qua `/register`. Trình duyệt dùng chứng chỉ tự ký do bạn vừa tạo. Keycloak local khởi động tại `http://localhost:8081`. Cấu hình Compose mặc định dành cho môi trường phát triển trên máy riêng. Dừng dịch vụ và giữ dữ liệu bằng `docker compose down`.

### Chạy kiểm thử

```bash
docker compose up -d db
(cd backend && mvn -B test)
(cd frontend && npm ci && npm run typecheck && npm test)
```

Các lệnh trên cần thêm JDK 21, Maven và Node.js 24. Xem [.github/workflows/ci.yml](.github/workflows/ci.yml) để biết môi trường CI và cách chạy kiểm thử tích hợp. Dùng [.env.example](.env.example) làm mẫu cấu hình riêng khi triển khai.

## Bản phát hành

Signature V17 đã nâng cấp dữ liệu AWS từ Flyway V13 đến V17. Hậu kiểm xác nhận HTTPS công khai, cách ly tenant và năm container hoạt động trên EC2 2 GiB. Phép đo AWS qua HTTPS loopback đạt p95 **79,85 ms** cho API danh sách học viên, trên 60 yêu cầu và 0 lỗi. Safari trên thiết bị thật và thực nghiệm CH2 chưa được nghiệm thu cho bản này. [Xem phạm vi kiểm thử và digest](evidence/signature-public/README.md)
