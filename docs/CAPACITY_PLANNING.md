# Ước tính sức chứa EduNest

Các kịch bản dưới đây dùng giả định 30% tài khoản hoạt động mỗi ngày, 10% trong số đó đồng thời ở giờ cao điểm, 100 học viên mỗi tenant, 1 thông báo/tháng cho mỗi học viên và 1–2 segment/thông báo. Tỷ lệ cần được thay bằng số liệu vận hành khi có. Tài khoản đăng ký và học viên được mô hình hóa độc lập.

| Tài khoản đăng ký | DAU ước tính | Đồng thời ước tính | Tenant | Học viên | SMS/tháng | Segment/tháng |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 30 | 3 | 1 | 100 | 100 | 100–200 |
| 1.000 | 300 | 30 | 10 | 1.000 | 1.000 | 1.000–2.000 |
| 10.000 | 3.000 | 300 | 100 | 10.000 | 10.000 | 10.000–20.000 |

PostgreSQL đo 10,28 MB cho A, 11,56 MB cho B, 24,28 MB cho C và 37,38 MB cho D. Đây là dữ liệu một kỳ trên cụm thử nghiệm, có chi phí catalog cố định. C dùng thêm bốn tài khoản đăng nhập. Soak C ghi RSS backend 432–468 MiB và 10 kết nối backend quan sát, chưa đủ để xác nhận cấu hình 30 hoặc 300 đối tượng đồng thời. Ở 24 RPS, body học viên 2.202 byte tương đương khoảng 53 kB/s khi toàn bộ traffic là route danh sách học viên. [Quy mô fixture](../evidence/phase6-performance/dataset-scales.json) · [RSS](../evidence/phase6-performance/backend-process.jsonl)

Backend dùng 51,19 giây CPU trong khoảng 101,32 giây quan sát quanh soak, tương đương 0,51 core trung bình trên máy thử nghiệm. Nếu một người đồng thời phát trung bình một request mỗi 4 giây và workload có chi phí giống bài đọc hỗn hợp, ba quy mô tương ứng khoảng 0,75, 7,5 và 75 RPS. Dùng tỷ lệ lab 0,51 core/24 RPS để ngoại suy phân bổ CPU khoảng 0,02, 0,16 và 1,6 core backend, trước headroom và chi phí PostgreSQL, Keycloak, scheduler. Quy mô 75 RPS chưa có kiểm chứng trên backend và cần thử chính sách gateway với nhiều địa chỉ nguồn hợp lệ.

- CPU và RAM cần được đo trên image và hạ tầng đích với workload đọc/ghi tương ứng. Mức đồng thời 30 và 300 ở bảng là kịch bản lập kế hoạch. Không dùng số tenant trong dataset C để suy ra số người dùng đồng thời được hỗ trợ.
- Dung lượng PostgreSQL từ inventory của fixture bao gồm dữ liệu và indexes ở một kỳ học phí. Với (M) tháng giữ lại, dự báo riêng bảng tăng theo kỳ như hóa đơn, điểm danh, audit và outbox. Dự trù riêng WAL, autovacuum, từng bản snapshot và dung lượng restore.
- Số connection tối đa xấp xỉ `backend_replicas × backend_pool_max + keycloak_pool_max + headroom quản trị`. Kiểm tra tổng không vượt `max_connections`; tăng replica khi CPU, latency và pending pool cho thấy cần thiết.
- Băng thông của một route xấp xỉ `RPS × bytes/phản hồi` trước khi tính nén, HTTP overhead và retransmission. Đo hỗn hợp trang và luồng xuất khi phân bổ băng thông.
- Kho backup tối thiểu dự trù `kích thước bộ app + identity × số bản giữ lại` với dung lượng staging riêng. Bản ngoài host có chính sách lưu giữ riêng.
- Chi phí SMS bằng segment thực tế × đơn giá đã duyệt, cộng phí Brandname hoặc chi phí cố định nếu có. Chi phí email dựa trên fallback thực tế, số lần gửi và biểu phí. Báo giá chưa được xác nhận.

[Host và số bảng đo thật](../evidence/phase6-performance/database-inventory.txt) · [Báo cáo tải](LOAD_TEST_REPORT.md) · [Số đo hàng đợi](NOTIFICATION_QUEUE_BENCHMARK.md)
