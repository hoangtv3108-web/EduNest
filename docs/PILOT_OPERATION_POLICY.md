# Chính sách vận hành pilot EduNest

## Phạm vi

- VM lab dùng Ubuntu 24.04.5 LTS, 2.048 MiB và 2 vCPU. QEMU dùng `q35,kernel-irqchip=off`, WHPX, `-cpu host` và chuyển tiếp SSH qua loopback. PostgreSQL, Keycloak và backend ở mạng Compose nội bộ.
- Pilot giới hạn ở hai trung tâm tổng hợp gốc. Kết quả 10 VU mô tả tải mô phỏng, với mỗi VU dùng phiên riêng. Lượt 20 VU ngắn chỉ xác nhận cơ chế tăng tải. Căn cứ mở rộng là benchmark theo công việc, dung lượng và giới hạn đã đo. Xem [báo cáo VM](FULL_VM_2GB_BENCHMARK.md).
- Trạng thái pre-cloud xem [báo cáo 7D](PHASE_7D_SECURITY_RELEASE_REPORT.md). Phase 7E cần chủ dự án duyệt riêng sau khi các gate đóng.

## Nhập Excel

| Profile | Giới hạn dữ liệu mỗi tệp | Cấu hình |
| --- | ---: | --- |
| 2 GiB | 250 | Compose đặt `PILOT_EXCEL_MAX_DATA_ROWS` mặc định `250`. |
| 4 GiB | 10.000 | Backend mặc định `edunest.excel.max-data-rows=10000`. |

Dùng mẫu `.xlsx`, giữ đúng tiêu đề và chia tệp 2 GiB thành các lô tối đa 250 dòng dữ liệu. Bỏ qua dòng rỗng và không tính tiêu đề. Chờ từng lô hoàn tất trước khi gửi lô kế tiếp. Màn hình học viên đọc giới hạn từ `GET /api/hoc-vien/excel/limits` trước khi cho xem trước tệp. Backend kiểm tra cả hai thao tác xem trước và nhập. Hàng rào cấu trúc workbook, giới hạn multipart 2 MiB và kiểm tra tệp vẫn áp dụng. Tệp vượt ngưỡng bị từ chối toàn bộ.

SHA-256 của nội dung gốc là khóa idempotency theo tenant. `COMMITTED` có xác nhận lô đã commit. `NOT_CONFIRMED` cho biết chưa có xác nhận tại thời điểm tra cứu. Khi kết nối gián đoạn hoặc hết thời gian, giữ nguyên tệp, tra cứu lại và chỉ thử lại với cùng nội dung. Nếu nhận phản hồi nhập có dòng không hợp lệ, đối chiếu số dòng lỗi theo quy tắc nghiệp vụ trước khi tách lô tiếp theo. Một xung đột trong giao dịch sẽ rollback học viên, phụ huynh và biên nhận. Chi tiết tại [kiểm thử Excel](EXCEL_IMPORT_RELIABILITY_REPORT.md).

## Vận hành và rollback

- Giữ SMS, email, fallback và scheduler gửi thật ở trạng thái tắt trong lab. Kiểm thử queue dùng driver giả hoặc dữ liệu tổng hợp, với kết quả theo event và attempt.
- Đo Student List p95 theo từng khoảng 120 giây với ngưỡng 500 ms. Theo dõi lỗi HTTP, `MemAvailable`, CPU, I/O, swap và các bộ đếm OOM/restart trước khi quyết định phạm vi pilot.
- Chạy backup dữ liệu và Keycloak, kiểm tra SHA-256, thử restore độc lập. Chỉ đưa backup sang off-host sau khi điểm đến và chi phí có phê duyệt riêng. Giữ bộ backup lab cách ly với dữ liệu thật.
- Khi rollback ứng dụng trong VM, dùng overlay đã lưu `compose.2gb.before-phase7d.yml` và hai tag `edunest-backend:pilot-7a2-final` / `edunest-frontend:pilot-7a2-final`. Chỉ recreate backend/frontend bằng Compose. Giữ nguyên DB volume, Keycloak, Caddy và biên nhận đã commit. Không có migration DB mới trong release Excel này. Xác nhận lại readiness và HTTPS trước khi sử dụng.

Lệnh rollback tức thời trên guest lab sau khi người vận hành chọn quay về 7A.2:

```sh
cd "$HOME/edunest-phase7a2-final"
PILOT_BACKEND_IMAGE=edunest-backend:pilot-7a2-final \
PILOT_FRONTEND_IMAGE=edunest-frontend:pilot-7a2-final \
docker compose --env-file .env.vm-lab -p edunest-phase7a2-vm \
  -f docker-compose.prod.yml -f infra/performance/compose.loopback.yml \
  -f infra/deployment/compose.2gb.before-phase7d.yml \
  -f infra/deployment/compose.2gb-vm-lab.yml \
  up -d --no-deps --no-build --pull never backend frontend
```

Để giữ rollback qua lần vận hành kế tiếp, đồng bộ hai tag trong `.env.vm-lab` và dùng overlay tương ứng. Bản 7A.2 cần áp dụng lô 250 dòng theo quy trình vận hành do chưa có giới hạn mới ở backend.
