# Kiểm toán hiệu năng PostgreSQL

Dataset C có 100 tenant, 10.000 học viên, 10.000 phụ huynh, 500 lớp và 500 buổi. Ghi danh, điểm danh và hóa đơn có 10.000 dòng mỗi bảng. Dung lượng database khi đo là 24.278.719 byte. PostgreSQL 18.6 dùng `max_connections=100`, `shared_buffers=128 MiB` và `work_mem=4 MiB`. [Inventory và thống kê](../evidence/phase6-performance/database-inventory.txt)

| Truy vấn với RLS | Một lần EXPLAIN ANALYZE |
|---|---:|
| Danh sách học viên cũ | 0,734 ms |
| Tải phụ huynh cũ | 0,664 ms |
| Đếm dòng học viên có lọc tenant | 0,269 ms |
| Trang 10 học viên và phụ huynh | 1,731 ms |
| Ghi danh đang học theo lớp | 0,307 ms |
| Điểm danh theo buổi | 0,305 ms |
| Hóa đơn quá hạn | 0,095 ms |
| Tổng hợp học phí | 0,984 ms |
| Audit theo thời gian | 0,191 ms |
| Ứng viên trong queue | 0,211 ms |

Đường dẫn học viên mới đếm và lấy trang trong transaction chỉ đọc trên cùng snapshot. Hai truy vấn trả 10 DTO cho một trang thay vì đọc hai tập entity rồi gửi toàn bộ qua mạng. Tổng thời gian SQL của count và nối trong plan riêng cao hơn hai lệnh SQL cũ, trong khi khối lượng JSON giảm. Phép so HTTP và pgbench đo hai lớp khác nhau.

Điều tra học phí phát hiện vòng lặp tra cứu ghi danh, lớp, học viên và phụ huynh cho từng hóa đơn. Phép chiếu DTO dùng một truy vấn nối có khóa tenant trên mỗi quan hệ, giữ điều kiện bỏ hóa đơn thiếu ghi danh và các giá trị hiển thị khi dữ liệu lịch sử thiếu. Bộ lọc kỳ tiếp tục giữ cách so sánh Java đã dùng cho lịch sử.

Các plan cho thấy index tenant, ngày đóng, lịch, audit và queue đã có thể phục vụ workload. Ở quy mô thử nghiệm, chưa có bằng chứng đủ về lợi ích sau khi tính chi phí ghi và lưu trữ để thêm index. Các cặp index tiền tố trùng tiềm năng cần số liệu dài hạn trước khi bỏ. Query usage SMS tính lịch theo múi giờ và tổng tháng, cần đo riêng với lịch sử nhiều tháng và retry trước khi đổi. Khóa ngoại lịch sử đợi đối soát dữ liệu trước khi validate.

[Plan RLS](../evidence/phase6-performance/query-plan-rls-on.txt) · [Mã EXPLAIN](../infra/performance/explain.sql)
