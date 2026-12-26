# Quy tắc chờ xác nhận

| Trạng thái | Chủ đề | Quyết định cần có |
|---|---|---|
| BLOCKED | Phạm vi kỳ thu | Dùng ngày bắt đầu/kết thúc kỳ, lịch thực học hay tổng buổi theo gói. Quy định riêng cho ngày nghỉ, buổi hủy, học bù và lịch chưa điểm danh. |
| BLOCKED | Vào giữa kỳ, nghỉ và chuyển lớp | Chốt ngày hiệu lực, buổi phát sinh ở lớp cũ/mới, giữ tiền hoặc chuyển công nợ, lịch sử khi quay lại lớp cũ. Schema chưa có ngày kết thúc ghi danh. V15 bổ sung trạng thái hủy buổi và liên kết học bù trên bản Signature local. |
| BLOCKED | Biểu phí và khóa sổ | Cách chụp biểu phí theo thời điểm, miễn phí, làm tròn theo VNĐ, điều chỉnh hoặc hủy hóa đơn và chứng từ cho khoản đã thu. |
| BLOCKED | Thu một phần, trả trước, hoàn tiền | Chốt mô hình sổ thanh toán, khóa chống ghi trùng theo giao dịch và quyền điều chỉnh. API hiện xác nhận trạng thái toàn bộ hóa đơn. |
| BLOCKED | Định danh học viên và phụ huynh | Chốt mã học viên ổn định và quy trình xử lý số liên hệ dùng chung, số đã đổi, hồ sơ giống nhau trong các workbook khác nhau và nhập lại tệp trước khi có biên nhận. |
| BLOCKED | KPI và dữ liệu cũ | Chốt chỉ số theo người hay hóa đơn, kỳ hoặc hạn đóng, mẫu số và cách xử lý hóa đơn đã thu thiếu ngày thanh toán. Cần nguồn kế toán và snapshot được cấp phép để đối soát. |
| BLOCKED | Quá hạn và gửi nhắc | Chốt chính sách nhắc sau hạn và phục hồi lần gửi có kết quả bất định. Đối soát lịch sử từng chạy giả lập với nhà cung cấp trước khi thay đổi trạng thái cũ. |
| BLOCKED | Đồng bộ tài khoản giữa hai hệ thống | Quy trình vận hành khi Keycloak tạo thành công nhưng response bị mất, hoặc khi thao tác bù trừ thất bại. Cần nguồn đối chiếu và phê duyệt trước khi xóa tài khoản. |
