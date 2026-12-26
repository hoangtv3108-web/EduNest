# Tích hợp và kích hoạt SMS

## Kiểm thử eSMS Sandbox trên Windows

Chạy `powershell -NoProfile -File .\scripts\Test-EsmsSandbox.ps1` từ thư mục EduNest. Sau khi test cục bộ đạt, nhập `ApiKey`, `SecretKey` và một số di động Việt Nam bạn kiểm soát vào lời nhắc ẩn. Script chỉ chuyển các giá trị cho tiến trình Java qua stdin và ghi mã kết quả vào `evidence/phase8c/esms-sandbox-result.txt`. Lượt thử dùng Brandname và nội dung mẫu dành cho Sandbox của eSMS. Request luôn gửi `Sandbox=1` tới endpoint HTTPS chính thức. [Tài liệu Sandbox](https://developers.esms.vn/esms-api/moi-truong-test-sandbox)

`ESMS_SANDBOX_ACCEPTED` nghĩa là eSMS chấp nhận yêu cầu thử. Sandbox không phát SMS và không tính phí. Adapter thử nằm cạnh mô-đun SMS để dùng lại kiểm tra số và kiểu kết quả. Dispatcher vận hành chưa chọn adapter eSMS. SMS thật giữ tắt cho đến khi có xác nhận quyền gửi, Brandname và mẫu nhắc học phí được duyệt. [API eSMS CSKH](https://developers.esms.vn/esms-api/ham-gui-tin/tin-nhan-sms-otp-cskh)

## Điều kiện vận hành

- Xác nhận nhà cung cấp, hạn mức và báo giá, Brandname được nhà mạng cấp, phân loại nội dung CSKH, mẫu và các mạng được phép gửi. Bản adapter Twilio dùng Brandname cấu hình từ máy chủ và chỉ gửi số di động Việt Nam.
- Xác nhận căn cứ liên hệ, quyền sở hữu số, người chịu trách nhiệm thanh toán và thời hạn lưu. Đánh giá xử lý dữ liệu với nhà cung cấp, đặc biệt khi có dữ liệu trẻ em hoặc truyền dữ liệu ra nước ngoài. [Luật 91/2025/QH15](https://vanban.chinhphu.vn/?classid=1&docid=214590&pageid=27160&typegroup=) · [Nghị định 356/2025](https://vanban.chinhphu.vn/?docid=216387&pageid=27160) · [Nghị định 91/2020](https://vanban.chinhphu.vn/?docid=200773&pageid=27160)
- Chỉ thử gửi thật sau khi chủ dự án duyệt tài khoản thử, số hoặc Email thử, số lần và ngân sách. Không dùng dữ liệu phụ huynh đang lưu để thử hàng loạt.

## Cấu hình máy chủ

| Biến | Ý nghĩa |
|---|---|
| NOTIFICATION_ENABLED | Công tắc máy chủ, mặc định false |
| NOTIFICATION_SCHEDULER_ENABLED | Bật job. Mặc định false |
| NHAC_NO_CRON | Nhịp xử lý mặc định mỗi năm phút |
| SMS_ENABLED | Bật SMS, mặc định false |
| SMS_PROVIDER | Adapter hiện có là twilio |
| SMS_TWILIO_ACCOUNT_SID, SMS_TWILIO_API_KEY, SMS_TWILIO_API_SECRET | Tài khoản và API key backend có quyền gửi và tra cứu Messages. Lưu ở secret store |
| SMS_BRANDNAME | Tên đã được cấp đúng chữ hoa/thường |
| EMAIL_FALLBACK_ENABLED | Công tắc SMTP dự phòng độc lập, mặc định false |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, NHAC_NO_EMAIL_FROM | SMTP và địa chỉ From đã duyệt |

Triển khai Flyway V8 trước khi vận hành. Mở cài đặt tenant, duyệt tình trạng liên hệ, cấu hình mốc và hạn mức. Bật công tắc theo thứ tự từ môi trường thử được cấp phép. Nếu cần ngừng gửi, tắt công tắc máy chủ và scheduler. Giữ nguyên event/attempt để đối soát. Không quay lại adapter ZNS trên dữ liệu mới.

## API quản trị

- GET/PUT `/api/nhac-no/cai-dat`, GET `/api/nhac-no/tong-quan`.
- GET/PUT `/api/nhac-no/nguoi-nhan/{id}` với ID phụ huynh đã liên kết. Chỉ nhận cờ xác nhận kênh, đọc địa chỉ thực từ hồ sơ cùng tenant.
- GET `/api/nhac-no/hoa-don/{id}/xem-truoc`. POST `/api/nhac-no/hoa-don/{id}/yeu-cau` với fingerprint của preview trả về. 202 nghĩa là đã xếp hàng. 409 nghĩa là dữ liệu thay đổi, trùng hoặc chạm giới hạn.
- GET `/api/nhac-no/thong-bao`, POST `/api/nhac-no/thong-bao/{id}/huy` cho sự kiện còn chờ.
- GET `/api/nhac-no/lich-su` cho dữ liệu cũ. POST `/api/nhac-no/chay-ngay` và `/chay-thu` chỉ đếm ứng viên thử, không kích hoạt nhà cung cấp.

Twilio dùng HTTPS tạo Message với form To, From, Body, rồi tra cứu Message SID xác thực theo credential máy chủ. Code kiểm tra SID và account trước khi ghi trạng thái. Không có webhook công khai. Bộ test credential Twilio cũ không xác minh phát tin thật và không phải cấu hình vận hành của adapter Brandname. [Message Resource](https://www.twilio.com/docs/messaging/api/message-resource) · [Test credentials](https://www.twilio.com/docs/iam/test-credentials)
