# Quy tắc nghiệp vụ EduNest

## Có căn cứ tài liệu

- README mô tả theo dõi học phí đúng hạn theo kỳ và đo thời gian điểm danh thực tế. Chỉ số nghiên cứu là mục tiêu, kết quả pilot chưa được cung cấp.
- Báo cáo UI mô tả thanh toán toàn bộ và hoàn xác nhận. API, DTO và schema hiện không có sổ giao dịch, thanh toán một phần hoặc hóa đơn hủy.
- Vai trò quản trị làm nghiệp vụ trung tâm. Giáo viên chỉ thao tác trên lớp có liên kết. Phụ huynh đọc hồ sơ qua tài khoản đã liên kết. Tenant lấy từ JWT hợp lệ và RLS áp dụng trên từng giao dịch.

## Quy tắc đang thực thi

| Nghiệp vụ | Quy tắc |
|---|---|
| Đăng ký | Tạo tài khoản quản trị và vai trò ở Keycloak trước. Ghi tenant và tài khoản trong một giao dịch DB. Nếu DB thất bại, gọi bù trừ Keycloak với ID vừa tạo. Email được chuẩn hóa trước khi đăng ký. |
| Học viên | Excel tạo học viên và liên kết phụ huynh theo số điện thoại trong phạm vi tenant. Chỉ dòng hợp lệ được xét nhập. Cùng tenant và cùng tệp đã có biên nhận thì không tạo hồ sơ lần nữa. Lỗi khi ghi DB rollback toàn lượt. |
| Ghi danh | Một bản ghi theo cặp lớp–học viên, tối đa một ghi danh đang học tại một thời điểm. Ngày và trạng thái có vai trò riêng. Hồ sơ đã phát sinh điểm danh hoặc hóa đơn phải giữ lịch sử. |
| Lịch | Cùng lớp hoặc cùng giáo viên không được trùng khoảng giờ. Hai buổi liền kề với giờ kết thúc bằng giờ bắt đầu là hợp lệ. Buổi qua đêm chưa được mô hình hỗ trợ. |
| Điểm danh | Dùng CO_MAT, VANG, CO_PHEP và trạng thái chưa có bản ghi. Tạo mới dựa trên ghi danh có ngày bắt đầu không sau ngày của buổi học. Thay đổi hàng loạt và nhật ký nằm trong một giao dịch. |
| Hóa đơn | Khóa nghiệp vụ là ghi danh và nhãn kỳ. Baseline đếm toàn bộ buổi đã lập lịch của lớp × mức học phí/buổi hiện tại rồi dùng kết quả cho các ghi danh của lớp. Đây là mô tả cách tính hiện hành, chưa phải chính sách tính đúng kỳ được trung tâm duyệt. |
| Thanh toán | Thao tác ghi nhận toàn bộ số tiền hóa đơn và ngày xác nhận theo giờ Việt Nam. Gửi lại cùng trạng thái là thao tác không đổi. Hóa đơn đã thanh toán giữ mức phí và hạn hiện có khi tính lại. |
| Công nợ | Hóa đơn chưa thanh toán có hạn đóng trước ngày hiện tại ở Việt Nam được xem là quá hạn. Bộ lọc tháng của báo cáo và biểu đồ phí sử dụng hạn đóng. |
| Nhắc phí | Theo cấu hình hiện tại, xét hóa đơn có số tiền dương, chưa thanh toán và sắp đến hạn trong cửa sổ 2–3 ngày. Nhắc nợ quá hạn không phải hành vi mặc định được triển khai. Trạng thái Đã gửi nghĩa là kênh trả thành công, không chứng minh người nhận đã đọc. |
| Audit | Ghi người thực hiện, đối tượng, thời gian và dữ liệu trước/sau trong cùng giao dịch với các thao tác có audit, gồm đổi mức phí mỗi buổi, đổi hóa đơn và xác nhận thanh toán. Bảng audit chỉ cho application role đọc và thêm. |

## Khác biệt cần xác nhận

README đếm học viên cho KPI nghiên cứu, trong khi mã đếm hóa đơn. Tổng quan xét các hóa đơn đã đến hạn qua nhiều kỳ. Báo cáo hiện tính theo toàn bộ hóa đơn có hạn trong tháng được chọn. Hai tỷ lệ có mẫu số khác nhau. Các quyết định còn mở nằm trong [quy tắc chờ xác nhận](BUSINESS_RULES_PENDING.md).
