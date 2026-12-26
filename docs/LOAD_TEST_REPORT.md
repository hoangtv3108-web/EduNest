# Kiểm thử tải EduNest

## Đo trên AWS EC2 ngày 16/12/2026

Trên EC2 t3.small 2 GiB, Backend RC2 cùng OCI digest với bản công khai dùng một database V13 riêng trong cùng PostgreSQL, nạp 100 trung tâm và 10.000 học viên tổng hợp bằng bộ seed hiện có. Sau 12 request làm nóng, 5 worker dùng một phiên Keycloak của tenant thử, gọi API học viên trang 10 dòng qua mạng Docker trên EC2. Có 480 request trong 20,02 giây, p95 **46,41 ms**, 0 lỗi, thấp hơn ngưỡng 500 ms trong phép đo này. Mỗi phản hồi phải chứa đúng 10 học viên của tenant thử. Đã dọn container và database benchmark. [Bằng chứng EC2](../evidence/phase8c/aws-public-ec2-latency.txt)

Smoke riêng qua HTTPS công khai từ Windows ghi 20 request, p95 265,0 ms trên dữ liệu tổng hợp nhỏ. Hai phép đo dùng đường truy cập, tải và số phiên khác nhau. Kịch bản AWS không kiểm tải hỗn hợp hay đo thời gian thao tác của người dùng thật. [Bằng chứng HTTPS](../evidence/phase8c/aws-public-direct-business.txt)

## Kết quả môi trường lab

Chrome đăng nhập qua Keycloak OIDC/PKCE. Node.js lấy access token trong bộ nhớ và gọi HTTP qua Nginx loopback. PostgreSQL sử dụng role runtime với FORCE RLS. Kịch bản đặt deadline 3 giây cho mỗi request, giới hạn tốc độ/công việc, dừng sau tối thiểu 5 lỗi nếu tỷ lệ vượt 5%, và lưu status, độ trễ, số byte và tenant fixture của từng mẫu. Token và tài khoản thử nghiệm được giữ ngoài bằng chứng. Phân vị dùng nearest rank.

## Dataset C và ngưỡng đồ án

Dataset C có 100 tenant và 10.000 học viên. Bài học thuật quay vòng qua 4 tài khoản quản trị của 4 tenant, kiểm tra từng trang chỉ chứa tên fixture của tenant tương ứng. `GET /api/hoc-vien?page=0&size=10` dùng trang 10 dòng như giao diện. Sau 12 yêu cầu warm-up, 5 VU gửi **479 request**, đạt **p95 18,61 ms** với **0 lỗi và 0 timeout**, thấp hơn ngưỡng 500 ms trong môi trường lab. [Mẫu đo học thuật](../evidence/phase6-performance/http-academic.json)

| Kịch bản C | VU | Cửa sổ thực | Mẫu | RPS quan sát | p95 học viên | Lỗi |
|---|---:|---:|---:|---:|---:|---:|
| Baseline đọc hỗn hợp | 5 | 20,17 s | 307 | 15,22 | 721,29 ms | 0 |
| Đọc hỗn hợp sau phân trang | 5 | 20,14 s | 477 | 23,69 | 51,05 ms | 0 |
| Học thuật chỉ API học viên | 5 | 20,18 s | 479 | 23,74 | 18,61 ms | 0 |
| Đồng thời hỗn hợp | 15 | 20,60 s | 479 | 23,26 | 22,81 ms | 0 |
| Stress gateway | 20 | 1,19 s | 88 | 73,80 | 12,78 ms | 5 HTTP 429 |
| Soak ngắn | 10 | 90,34 s | 2.159 | 23,90 | 24,76 ms | 0 |

Các lượt hỗn hợp chạm 12 API đọc gồm dashboard, học viên, học phí, lớp, lịch, điểm danh, ghi danh, hai báo cáo, audit, lịch sử và cài đặt thông báo. Lượt stress chạm giới hạn Nginx 30 request/s/IP với burst trước khi đạt trần backend, dừng sớm đúng cấu hình. Chỉ các lượt thành công được dùng để đánh giá ngưỡng đồ án. Soak 90 giây phù hợp phát hiện bất thường ngắn và còn thiếu phép ngâm dài.

Dataset A, B và D đã được dựng thành các CSDL riêng với 100, 1.000 và 20.000 học viên. Các bảng liên quan có đếm hàng thực. Các lượt HTTP trong bảng dùng dataset C. API chi tiết học viên riêng chưa có route. Excel import và Excel export đã chạy qua smoke, gồm xuất báo cáo. Chưa có p95 cho Excel batch lớn. [Số lượng bảng A/B/D](../evidence/phase6-performance/dataset-scales.json) · [Smoke bản cuối](../evidence/phase6-performance/browser-final.log)

| Nhóm | Mục tiêu lab đề xuất | Phạm vi kiểm chứng |
|---|---|---|
| Danh sách học viên | p95 ≤ 500 ms | Đạt với trang 10 và dataset C |
| API đọc còn lại | p95 ≤ 500 ms để duy trì điều hướng nhanh | Đọc hỗn hợp. Các route ít mẫu hơn bài học thuật |
| Báo cáo tổng hợp | p95 ≤ 1.000 ms | Hai endpoint đọc tháng |
| Ghi đơn lẻ | p95 ≤ 750 ms khi chạy tải ghi riêng | Có hồi quy transaction. Chưa đo p95 tải ghi HTTP |
| Excel import/export | Ngưỡng theo số hàng và định dạng | Có thao tác trình duyệt. Chưa benchmark batch lớn |

Soak có 12 mẫu tài nguyên. RSS backend dao động khoảng 432–468 MiB. PostgreSQL không ghi nhận lock wait ở thời điểm lấy mẫu. Không suy ra không có chờ ngắn giữa hai mẫu. `jstat` ghi heap và GC theo thời điểm. Chưa đo thời gian acquire/pending pool bằng Micrometer, độ trễ mạng diện rộng hoặc độ trễ provider thật. Đọc đồng thời sử dụng nhiều tenant với cùng vai trò quản trị.

Trên bản sao C dùng một lần, chín request chạy đồng thời qua Nginx và Keycloak với bốn tenant. Tenant A đọc trang học viên, B gửi hai cập nhật điểm danh cùng version, C đọc báo cáo học phí và D xem queue, ghi thanh toán hai lần và tạo hóa đơn cùng kỳ hai lần. Một ghi điểm danh thành công, một bị từ chối 409 và version trong DB tăng đúng một. Hai xác nhận thanh toán tạo đúng một audit, hai request tính phí tạo đúng 20 hóa đơn của lớp, queue vẫn 200 event. Thử nghiệm nhằm kiểm chứng bất biến ghi, chưa đủ mẫu để suy ra p95 tải ghi. Chưa chạy peak HTTP nhiều vai trò với scheduler hoặc bài noisy-neighbor riêng. [HTTP và trạng thái DB](../evidence/phase6-performance/mixed-concurrency.json)

## Chạy lại

Khởi động PostgreSQL thử nghiệm trên `127.0.0.1:55432`, Backend trên cổng 8080, Keycloak và Nginx/Frontend trên 8081 và 5173. Dùng tên DB theo guard của `seed.sql`, khởi tạo schema bằng Flyway, triển khai realm có audience mapper và giữ các transport tắt. Cấu hình `PHASE6_DB`, `PHASE6_PSQL`, `PHASE6_PLAYWRIGHT`, `PHASE6_CHROME` và đặt `PHASE6_ACCOUNTS` vào thư mục riêng ngoài evidence. `PHASE6_MODE=baseline` cấp tài khoản tổng hợp và chạy seed cho DB mới. Dùng `PHASE6_MODE=paged` và cùng account file để đo ứng dụng đã tối ưu. Truyền đường dẫn đầu ra qua `PHASE6_OUTPUT`. Chạy `node infra/performance/suite.cjs` để thực hiện chuỗi workload sau khi đã chuẩn bị dataset C.

[Kết quả thô và tài nguyên](../evidence/phase6-performance/) · [Script HTTP](../infra/performance/http.cjs) · [Các mức tải](../infra/performance/suite.cjs)
