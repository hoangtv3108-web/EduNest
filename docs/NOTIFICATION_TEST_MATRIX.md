# Ma trận kiểm thử thông báo Phase 5

| Module | Kịch bản | Kỳ vọng | Bằng chứng |
|---|---|---|---|
| Baseline | Maven, Vitest, typecheck, JAR và Vite | Giữ hành vi nghiệp vụ Phase 4 | 60 backend, 42 frontend ở lần chạy baseline |
| Định dạng | Số Việt Nam có dấu cách, rỗng, ký tự sai, quốc gia khác | Chỉ chuẩn hóa số di động VN phù hợp | SmsProviderTest |
| Segment | GSM cơ bản, ký tự mở rộng, Unicode, surrogate | Tính sau khi render và chia phần đúng giới hạn | SmsProviderTest |
| Adapter | HTTP 200/queue, tra cứu delivered và giá, 401, 429, 5xx, payload thiếu SID | Tách tiếp nhận, phát tin, lỗi và UNKNOWN | SmsProviderTest, HTTP test transport |
| Kênh thiếu cấu hình | SMS hoặc SMTP chưa sẵn | Trạng thái lỗi/không sẵn, không báo gửi thành công | MissingProviderTest |
| Scheduler | Trước hạn, ngày đến hạn, quá hạn | Xếp đúng mốc đã cấu hình | SmsOutboxTest và SchedulerTenantScopeTest |
| Điều kiện công nợ | Thanh toán sau khi xếp hàng | Hủy trước khi gọi transport | SmsOutboxTest |
| Đồng thời | Hai worker, cùng hóa đơn/mốc | Một event và một call, không giữ transaction khi gọi | SmsOutboxTest |
| Dự phòng | SMS thất bại xác định | Một Email attempt trên cùng event, SMTP tiếp nhận chỉ SUBMITTED | SmsOutboxTest, kênh SMTP kiểm thử |
| Không gửi trùng | Timeout/UNKNOWN và claim dở sau ngắt | Giữ để đối soát, không gọi lại SMS hoặc Email | SmsOutboxTest |
| Hạn mức | 429, một lượt thử đã giữ chỗ tại ngưỡng ngày | Giữ chỗ, lần kế tiếp chạm giới hạn và chỉ dùng kênh hợp lệ | SmsOutboxTest |
| Lịch sử | Dữ liệu ZNS cũ khi hệ thống đã dùng V8 | Mã kênh và trạng thái cũ đọc lại đúng | SmsOutboxTest |
| Cách ly | Đọc lịch sử, quan hệ liên hệ và hóa đơn ngoài tenant hoặc sai vai trò | Rỗng, 403 hoặc 404 tùy API. Không gửi | SmsOutboxTest và bộ hồi quy Phase 4 |
| Giao diện | Preview và trạng thái tiếp nhận | Preview không POST, tiếp nhận không hiển thị phát tin | NotificationCenter.test.jsx |
| Chrome thực | Cài đặt, preview, 21 kịch bản tenant và 32 kiểm tra responsive | Lưu được, không tự gửi và không đọc tenant khác | PASS qua Nginx, Keycloak và PostgreSQL |\n| Provider sandbox | Account/Brandname test đã được cấp | Hợp đồng dịch vụ thử được xác nhận | BLOCKED, chưa có thông tin cấp quyền |
| SMS thật / SMTP thật | Thiết bị và hộp thư thử được duyệt | Có bằng chứng riêng từ nhà cung cấp và người nhận | BLOCKED |
| Docker image | Build và chạy image | Cần Docker Engine | BLOCKED khi không có Docker Engine, kiểm tra cấu hình Compose đã chạy |

Kết quả tổng hợp và giới hạn thử qua trình duyệt ở [báo cáo Phase 5](PHASE_5_REPORT.md). Test transport chỉ nằm ở test source. Không dùng trạng thái của test transport làm bằng chứng phát tin thật.
