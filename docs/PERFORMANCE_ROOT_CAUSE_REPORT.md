# Điều tra hiệu năng Student List 7D

| Phân loại | Phát hiện |
| --- | --- |
| VERIFIED ROOT CAUSE trong truy vấn | Trang mặc định join 10.501 học viên và dựng hash từ 10.402 phụ huynh rồi sort trước LIMIT 10. Một phép `EXPLAIN ANALYZE` theo role runtime ghi 137,667 ms cho truy vấn lấy trang. |
| CONTRIBUTING FACTOR | Tải ghi và hoạt động Windows khác trùng thời gian với một số cửa sổ benchmark trước. VM dùng WHPX và `kernel-irqchip=off`. Các số I/O và page faults của sự cố lịch sử xác nhận biến thiên trong cùng khoảng thời gian. |
| HYPOTHESIS | JVM GC/pool, I/O và lịch CPU host có thể góp phần vào tail latency. Thiếu dữ liệu tương quan theo request, GC, pool và host khi spike xảy ra. |
| UNKNOWN | Nguyên nhân gốc của p95 568,95 ms trước đây và phần chênh từ query đến p95 HTTP trong mixed. |

V12 thêm index `(tenant_id, ho_ten COLLATE "vi-x-icu", id)`. Truy vấn với sort tên/ngày sinh và không tìm kiếm được phân trang trước khi join. Tìm theo phụ huynh hoặc sort phụ huynh vẫn join trước để giữ ngữ nghĩa. SQL giữ bộ lọc tenant rõ ràng, JOIN cùng tenant, phân trang ổn định theo ID và RLS trong cùng transaction snapshot. Phép đo sau cho câu lấy trang là **1,719 ms**, dùng index mới và 10 lần tra index phụ huynh. Đây là hai ảnh chụp truy vấn, chưa xác minh p95 API. Query đếm riêng quan sát 15,833 ms trước và khoảng 53 ms sau, cần đo lặp trước khi tối ưu tiếp. [Trước](../evidence/phase7d-pre-cloud/remediation/student-list-explain.txt) · [Sau](../evidence/phase7d-pre-cloud/remediation/student-list-after-and-grants.txt)

Rollback phần ứng dụng bằng image trước khi tối ưu, giữ dữ liệu. Index chỉ bổ sung cấu trúc truy vấn. Không thay đổi RAM, pool, JWT, RLS hoặc độ bền transaction. [Cửa sổ đo kế tiếp](CONTROLLED_MIXED_WORKLOAD_REPORT.md)
