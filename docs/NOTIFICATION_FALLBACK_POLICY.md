# Chính sách dự phòng và phục hồi thông báo

| Kết quả SMS | Xử lý |
|---|---|
| Chưa có SMS khả dụng hoặc số chưa được xác nhận | Dùng Email nếu máy chủ, tenant và người nhận đều cho phép |
| Vượt dự trù segment hoặc ngân sách | Bỏ qua SMS. Email chỉ khi đáp ứng đầy đủ chính sách dự phòng |
| HTTP 429 xác định chưa tạo Message | Chờ thử lại theo cấp số nhân 60, 120, 240 giây, tối đa số lần tenant đã cấu hình. Nhịp scheduler quyết định thời điểm thực tế |
| Từ chối HTTP rõ ràng hoặc Message failed/undelivered đã tra cứu | Có thể dùng Email sau khi kiểm tra lại cùng hóa đơn và người nhận |
| Nhà cung cấp xác nhận SENT hoặc DELIVERED | Không gửi thêm Email trừ khi có kết quả thất bại xác định sau đó và còn trong lịch cho phép |
| Timeout, JSON không xác minh, 5xx hoặc tiến trình mất sau khi claim | UNKNOWN. Không tự retry và không tự chuyển Email |
| Email đã được SMTP tiếp nhận | SUBMITTED với mã SMTP_ACCEPTED. Không suy diễn người dùng đã nhận hoặc đã đọc |
| Địa chỉ Email thiếu quyền, SMTP chưa bật hoặc không có kênh phù hợp | Ghi FAILED với audit. Không sinh trạng thái thành công |

Chuyển Email dùng cùng event. Attempt mới ghi bộ đếm và đích đã che. Email chỉ thử một lần. Lần thử qua provider thực hiện ngoài giao dịch PostgreSQL. Retry hoặc fallback giữ nguyên cho tới khi hợp lệ trong cùng ngày và giờ gửi đã cấu hình. Hóa đơn đã thu, khác số tiền/hạn, người nhận đổi, hoặc sự kiện không còn đúng lịch sẽ bị hủy khi xử lý.

SUBMITTED nghĩa là hệ thống gửi đã tiếp nhận. SENT và DELIVERED chỉ phản ánh trạng thái provider trả về. GET xác thực theo Message SID được giới hạn lượt mỗi chu kỳ và dừng tra cứu sau 48 giờ. Kết quả GET tạm thời bất định không hạ trạng thái trước đó. UNKNOWN có SID có thể được đối soát bằng GET. Nếu không lưu được SID sau khi nhà cung cấp có thể đã nhận, quản trị dùng thời điểm và dữ liệu đã che để đối chiếu trên kênh vận hành được cấp phép. Không hỗ trợ gửi lại mù hoặc xác nhận DELIVERED thủ công.

Không có webhook công khai trong Phase 5. Báo cáo phát tin dùng phương thức GET xác thực, nên không cần tin vào tenant ID hoặc trạng thái do caller gửi. Triển khai webhook riêng chỉ sau khi xác minh yêu cầu chữ ký của nhà cung cấp đã chọn.
