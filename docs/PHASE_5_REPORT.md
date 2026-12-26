# Báo cáo Phase 5 EduNest

Ngày kiểm tra 06/12/2026 theo giờ Việt Nam. Phase 5 đưa luồng nhắc học phí sang SMS ưu tiên và Email dự phòng, với cả hai kênh mặc định tắt. Không thay công thức học phí, triển khai Keycloak, PostgreSQL RLS hoặc quyền tenant từ Phase 4.

## Thay đổi

| Khu vực | Kết quả |
|---|---|
| ZNS | Gỡ ZaloZnsKenhNhacNo, cấu hình ZNS, khóa triển khai ZNS và luồng thao tác gửi cũ. Giữ mã kênh trong dữ liệu chỉ đọc và migration cũ |
| Nhà cung cấp | Khảo sát eSMS, SpeedSMS, Stringee, Twilio. Adapter Twilio dùng HTTPS POST Message và GET theo SID. eSMS là ứng viên ưu tiên lấy báo giá tại Việt Nam |
| Người nhận | Xác nhận theo phụ huynh được liên kết, chuẩn hóa số di động VN, khóa xác nhận theo thông tin đã xác minh. Thay đổi số hoặc Email làm xác nhận cũ mất hiệu lực |
| Scheduler | Mốc cấu hình và giờ Việt Nam, kiểm tra lại công nợ ngay khi claim. Giới hạn sự kiện theo hóa đơn và hạn TTL theo ngày nhắc |
| Gửi và phát tin | Event và attempt tách riêng. SUBMITTED, SENT và DELIVERED mang nghĩa khác nhau. Tra cứu xác thực, không công bố webhook |
| Chống trùng | Khóa duy nhất theo tenant, hóa đơn, kỳ và mốc. Reservation commit trước I/O, claim đồng thời được tuần tự hóa |
| Retry và Email | Chỉ retry lỗi xác định chưa được tiếp nhận. UNKNOWN không retry hoặc fallback tự động. Một Email dự phòng dùng cùng event |
| Chi phí | GSM-7 và Unicode, tính sau render. Giới hạn theo ngày/tháng, ngân sách VNĐ khi có giá dự trù, giá thực và tiền tệ nếu có báo cáo |
| DB và audit | V8 thêm 4 bảng FORCE RLS và FK ghép tenant, không sửa lịch sử. Audit ghi cài đặt, mẫu, quyền nhận, yêu cầu thủ công, hủy, retry, fallback và kết quả |
| API và giao diện | Notification Center có lịch sử, tìm/lọc, cấu hình, xác nhận người nhận và xem trước. Tách endpoint xem trước khỏi POST xếp hàng. Tuyến quét cũ chỉ đếm ứng viên |

## Kết quả kiểm thử

| Kiểm tra | Baseline | Sau Phase 5 |
|---|---|---|
| Backend | 60 PASS | 70 PASS, 0 FAIL, 0 SKIPPED |
| Frontend | 42 PASS | 44 PASS, 0 FAIL, 0 SKIPPED |
| Build | JAR, typecheck và Vite đạt | JAR, typecheck và Vite đạt |
| PostgreSQL | V1–V7 | V8 áp dụng trên PostgreSQL cô lập, 4/4 bảng mới có FORCE RLS |
| API tenant | Bộ 30 kiểm tra Phase 4 | Bộ Phase 4 đạt lại trong Maven, có thêm tình huống quyền người nhận và thông báo |
| Chrome qua Nginx, Keycloak, PostgreSQL | 21/21 tenant | 21/21 đạt lại. Ba kiểm tra tenant bổ sung, 32 kiểm tra responsive, lưu cài đặt và preview không gửi đạt |\n| Compose | Cấu hình dev/prod | Cả hai qua kiểm tra cú pháp |

Các kiểm thử SMS và SMTP dùng HTTP và transport kiểm thử trong môi trường cô lập. Ba test dispatcher cũ được thay bằng ca tích hợp V8 cho chống gửi trùng, trạng thái tiếp nhận và thiếu TenantContext. [Bằng chứng tổng hợp](../evidence/phase5-notification/README.md)

## Điều kiện còn mở

- SMS thật, Brandname, số thử và DLR của nhà mạng chưa được cấp quyền xác minh. SMTP thật cũng chưa được xác minh. Không có tin thật được gửi trong kiểm thử.
- Schema hiện chỉ có một phụ huynh liên kết cho mỗi học viên. Gửi tới số riêng của học viên, nhiều giám hộ hoặc người thanh toán độc lập cần mô hình liên kết và chính sách tuổi/quyền liên hệ do chủ dự án xác nhận. Xác minh quyền sở hữu là xác nhận ngoài hệ thống của quản trị, chưa có OTP.
- Hóa đơn thanh toán một phần, hủy và hoàn tiền chưa được mô hình nghiệp vụ Phase 3 phê duyệt. Dispatcher chỉ xét hóa đơn hiện hành chưa thanh toán, có số tiền dương. Thông báo xác nhận thanh toán không tự kích hoạt.
- Giá dự trù phụ thuộc báo giá được duyệt. Chưa có hợp đồng, quy đổi ngoại tệ, credit hay cam kết chi phí thực. Cần đối chiếu quyền xử lý dữ liệu, đăng ký Brandname và nội dung trước khi gửi.
- Docker Engine chưa khả dụng để build image. Realm, PostgreSQL và reverse proxy thử nghiệm tách khỏi dữ liệu vận hành.

## Bằng chứng và tài liệu

[So sánh gateway](SMS_PROVIDER_COMPARISON.md) · [Kiến trúc](SMS_NOTIFICATION_ARCHITECTURE.md) · [Thay đổi yêu cầu](NOTIFICATION_CHANNEL_CHANGE.md) · [Tích hợp](SMS_INTEGRATION_GUIDE.md) · [Fallback](NOTIFICATION_FALLBACK_POLICY.md) · [Chi phí](SMS_COST_MANAGEMENT.md) · [Ma trận kiểm thử](NOTIFICATION_TEST_MATRIX.md)
