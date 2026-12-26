# Benchmark hàng đợi thông báo

Hai worker gọi luồng thật `NhacNoService.quetVaNhac` trên PostgreSQL với đồng hồ kiểm thử tại giờ gửi, tenant tổng hợp, cùng quy tắc tạo event và giữ ngân sách. SMS provider và email sender là test doubles, còn khóa, idempotency và transaction chạy thật. Hai tải được dựng bằng cách tạo hóa đơn đến hạn theo cùng một milestone rồi quét đến khi xử lý hết.

| Jobs | Thời gian tổng | Jobs/s | Backlog lớn nhất quan sát giữa vòng | Chờ trung bình | Xử lý p95 | Thời gian trong hệ thống trung bình |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 2,442 s | 40,95 | 50 | 1.427,81 ms | 49,09 ms | 1.452,87 ms |
| 1.000 | 31,718 s | 31,53 | 750 | 12.859,30 ms | 54,35 ms | 12.890,59 ms |

Tổng event được tạo bằng số job, kể cả quét lặp hai worker. Mỗi event ghi đúng một delivery attempt, trạng thái `SENT` do transport giả xác nhận. Backlog cuối, duplicate, retry, failed, unknown và fallback đều bằng 0 ở hai lượt tải thành công. Cắt mẫu giữa vòng có thể bỏ qua đỉnh tức thời. Chờ lấy từ `started_at - created_at` và p95 xử lý lấy từ `updated_at - started_at`. Tốc độ thể hiện cả tạo và xử lý trên fixture; chưa cắm độ trễ hoặc quota của nhà cung cấp.

Lượt hồi quy cuối đo 100 job ở 41,53 job/s và 1.000 job ở 12,45 job/s khi máy chia sẻ tài nguyên cho build. Sự biến thiên này cần được tính đến khi dùng kết quả cho capacity planning. [Log hồi quy cuối](../evidence/phase6-performance/backend-final.log)

Các bài kiểm thử riêng xác nhận timeout và reservation bị gián đoạn chuyển `UNKNOWN` với zero resend/fallback, từ chối vĩnh viễn có đúng một fallback, rate limit giữ retry và kiểm tra ngân sách trước lần gửi tiếp. Scheduler thử chuyển context tenant sau khi tenant trước ném lỗi. Thử restart worker bằng phục hồi reservation đã commit trong DB, còn kiểm thử kill worker khi đang gọi provider nằm ngoài kết quả này. [Log backend](../evidence/phase6-performance/backend-regression.log)

## Little’s Law

Hai phép đo là burst có pha lấp hàng đợi rồi rút xuống 0. Tốc độ đến và độ sâu hàng đợi thay đổi theo thời gian, vì vậy chưa đủ điều kiện dùng (L=\lambda W) để dự báo steady state. Với workload duy trì, thu số event tạo/xử lý độc lập theo cửa sổ, tích phân queue depth bao gồm `PROCESSING`, đo thời gian từ tạo đến trạng thái cuối và chỉ đối chiếu khi tốc độ vào và ra cân bằng trong nhiều cửa sổ.

Mặc định luồng xử lý tối đa 25 lượt claim mỗi lần quét một tenant. Với lịch 5 phút, trần lập lịch đơn giản là 5 lượt/phút/tenant trước chi phí xử lý, ngân sách, rate limit, khung giờ, retry và công việc của tenant khác. Throughput ở bảng đến từ việc gọi các vòng quét liên tiếp. Khi số tenant hoặc hóa đơn đồng hạn tăng, quan sát backlog theo thời gian và độ trễ công bằng giữa tenant trước khi điều chỉnh cron, batch hoặc worker.
