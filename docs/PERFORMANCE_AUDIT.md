# Kiểm toán hiệu năng EduNest

Baseline mã nguồn `3503d83` kèm các thay đổi Phase 1–5 trong working tree. Máy Windows 11 build 26300 có Intel i7-10610U, 8 logical processors và 34.064.916.480 byte RAM. Lab chạy Java 21.0.13, Spring Boot 3.5.16, PostgreSQL 18.6, Keycloak 24.0.5, Nginx 1.30.8, Node 24.14.1 và Vite 8.4.1. Số liệu qua loopback mô tả bản native; Caddy, TLS và Docker runtime cần xác minh riêng. [Host](../evidence/phase6-performance/host.json) · [Thông số DB](../evidence/phase6-performance/database-inventory.txt)

## Nút thắt và thay đổi

- Danh sách học viên đọc entity của cả tenant và gửi 100 dòng để UI tự cắt trang. API mới dùng count và phép nối DTO, kích thước mặc định 10 và giới hạn 100. Điều kiện tenant lấy từ JWT đã xác thực và bảng vẫn áp dụng FORCE RLS. Tham số không có `page` vẫn dùng hợp đồng mảng cũ. UI tìm kiếm theo tên và liên hệ, debounce 250 ms và phân trang/sort ở server. Collation ICU hỗ trợ tiếng Việt ngay cả khi locale mặc định của lab là C.
- Danh sách học phí phát sinh truy vấn tra cứu cho mỗi hóa đơn. Truy vấn projection mới gom các quan hệ với đồng dư tenant, giữ xử lý thiếu liên kết và cách so kỳ lịch sử. Công thức thanh toán, khóa và transaction ghi giữ theo quy tắc hiện tại.
- Dashboard đã lazy-load theo route. Recharts được tách tiếp thành chunk riêng chỉ tải khi có dữ liệu biểu đồ. Khung chờ giữ chiều cao biểu đồ hiện có. Phần CSS, icon và bố cục theo thiết kế EduNest. Lượt chạy trước đã có một timeout khi nạp lazy route trong Vitest. Hồi quy dùng `vi.dynamicImportSettled` để chờ đúng điểm đồng bộ.
- Queue giới hạn mỗi vòng 25 lượt claim. Benchmark đo riêng với fake sender, giới hạn theo tenant và transaction xử lý thật. Chu kỳ scheduler có log tổng hợp về tenant, lỗi, event, attempt và thời gian.

## So sánh HTTP và frontend

| Chỉ số | Trước | Sau phân trang | Điều kiện |
|---|---:|---:|---|
| p95 học viên | 721,29 ms | 51,05 ms | 5 VU, 20 s, 12 API. Hợp đồng thay đổi từ toàn danh sách sang 10 dòng |
| JSON học viên | 21.693 byte | 2.202 byte | Giảm 89,85%, HTTP body trong cùng dataset |
| p95 dashboard | 1.253,42 ms | 65,37 ms | Cùng kịch bản, số request thực và tải nền khác nhau |
| p95 học phí | 1.279,85 ms | 316,69 ms | Lượt sau ở đây chạy trước khi áp dụng projection học phí |
| p95 điểm danh đọc | 656,41 ms | 68,05 ms | Cùng kịch bản, số request thực và tải nền khác nhau |
| Throughput | 15,22 RPS | 23,69 RPS | Cùng trần 24 RPS |
| Tỷ lệ lỗi | 0% | 0% | 307 và 477 request |
| Dashboard JS gzip ban đầu của route | 106,46 kB | 3,47 kB | Khi chưa có dữ liệu biểu đồ. Chunk biểu đồ 103,26 kB |
| Entry JS gzip | 66,60 kB | 66,60 kB | Vite production build |

Baseline chạy trên máy Windows dùng chung lúc còn hoạt động build/kiểm thử. Throughput và p95 giữa hai lượt phản ánh môi trường thực đo, và không đủ để quy toàn bộ chênh lệch latency cho phân trang. Số byte là kết quả trực tiếp của hợp đồng trang. Phép đo học thuật sau có riêng 479 mẫu. Kích thước trang học viên và chunk biểu đồ được ghi tại log Vite và JSON. [Baseline](../evidence/phase6-performance/http-baseline-mixed.json) · [Sau phân trang](../evidence/phase6-performance/http-after-mixed.json) · [Vite build](../evidence/phase6-performance/vite-after.log)

Resource Timing ghi URL path, thời gian từ navigation đến request và kích thước body; dashboard gọi API tổng quan, hóa đơn và lịch sử khi có xác thực. LCP ở lượt baseline chưa có mẫu quan sát hữu ích. INP, Lighthouse score và WCAG 2.2 AA đầy đủ chưa được xác minh. RSS/GC dựa trên soak; không có mẫu RSS trước tương đương. Không tính tăng tốc CPU, GC, pool acquire hoặc queue throughput nếu chỉ có một phía của phép đo.

Kết quả HTTP trên cụm khôi phục với projection học phí ghi p95 54,85 ms trên 39 mẫu. So với 316,69 ms ở lượt trước projection, hai lượt khác cụm và qua các trạng thái warm-up khác nhau. Dữ liệu trực tiếp từ code cho thấy số truy vấn đọc hóa đơn giảm từ một truy vấn lấy danh sách cộng các lookup lặp theo quan hệ xuống một truy vấn projection. [Mẫu sau khôi phục](../evidence/phase6-performance/http-restored-mixed.json)
