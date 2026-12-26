# Toàn vẹn dữ liệu Phase 3

| Phạm vi | Cơ chế ghi và bảo toàn | Bằng chứng hoặc giới hạn |
|---|---|---|
| Tenant | JWT cấp tenant cho transaction PostgreSQL. Các truy vấn nghiệp vụ tiếp tục chịu RLS. V6 bật FORCE RLS cho biên nhận nhập và thu hồi UPDATE/DELETE từ application role. | 21 tình huống truy cập chéo qua MockMvc và PostgreSQL. JWT được cấp bởi bộ kiểm thử. |
| Lớp và lịch | Các thao tác thay đổi lịch và ghi danh đồng bộ trên hàng lớp. Khóa hàng giáo viên tuần tự hóa kiểm tra lịch khi lập lịch hoặc gán giáo viên. Lớp đã có lịch hoặc ghi danh được kết thúc để giữ lịch sử. | Test xóa lớp xác nhận hóa đơn và điểm danh còn nguyên. |
| Ghi danh | Hủy hồ sơ đã có hóa đơn hoặc điểm danh chuyển sang Đã nghỉ. V5 giữ giới hạn một ghi danh Đang học. | Test hủy ghi danh chỉ có điểm danh xác nhận cả bản ghi ghi danh và điểm danh. |
| Điểm danh | Phiên bản mỗi dòng, lớp được khóa trước khi kiểm tra quyền và danh sách. Phiên bản -1 biểu thị chưa có bản ghi. Ghi hàng loạt và audit cùng transaction. | Hai cập nhật khác nhau cùng phiên bản cho 200/409. Batch có bản cũ rollback cả dòng mới. Client cũ không gửi phiên bản vẫn có thể ghi theo thứ tự sau cùng. |
| Hóa đơn | Khóa lớp khi tính, tìm khóa kỳ theo nhãn bỏ khoảng trắng đầu/cuối và bỏ phân biệt hoa thường. Trùng lịch sử dừng tính lại. Mức phí và hạn đóng hóa đơn đã thu được giữ. Khóa hóa đơn khi xác nhận, dùng phiên bản đã đọc và bỏ qua thao tác lặp cùng trạng thái. | Hai lần tính tạo một hóa đơn. Hai lần xác nhận chỉ thêm một audit. Bản cũ muốn hoàn xác nhận bị từ chối. |
| Excel | Khóa hàng tenant trong lượt nhập. Biên nhận SHA-256 xác định tệp đã nhập theo đúng byte, commit cùng dữ liệu. Tiêu đề theo mẫu, dòng trùng và dữ liệu ngày sai được đánh dấu khi xem trước. | Hai request cùng tệp cho phép một lượt ghi. Định danh hồ sơ giữa hai tệp khác nhau chờ duyệt. |
| Nhắc phí | Khóa hóa đơn và kiểm tra lại trạng thái, hạn đóng và số tiền trước khi giữ chỗ gửi. Giới hạn thử lại và khóa duy nhất theo ngày/kênh vẫn áp dụng. Xử lý lỗi lưu tách khỏi lỗi nhà cung cấp. | Test repository trên PostgreSQL xác nhận bỏ qua hóa đơn đã đổi số tiền hoặc đã thu. Kiểm thử gửi dùng provider giả. Thành công phía nhà cung cấp và rollback DB vẫn là hai sự kiện độc lập cần đối soát. |
| Báo cáo và audit | Excel tổng hợp và chi tiết cùng snapshot lặp lại được. Audit thay đổi phát sinh trong cùng transaction, với dữ liệu trước/sau. | Các test tổng quan và báo cáo chạy với fixture. Nguồn kế toán thực tế chưa được cung cấp. |

V6 chỉ thêm cột phiên bản có mặc định 0 và bảng biên nhận. Không có migration xóa hoặc sửa nghiệp vụ bản ghi lịch sử. Các khóa ngoại V1–V5 giữ nguyên. Khóa ngoại ID độc lập có thể cho phép quan hệ chéo tenant nếu một công cụ ghi trực tiếp bỏ qua lớp API. Cần chạy đối soát trước khi cân nhắc các khóa ngoại ghép theo tenant.

Nhật ký tác vụ thất bại thuộc log vận hành. Audit giao dịch mô tả các thay đổi đã commit. Cần kiểm tra dữ liệu lặp và ID quan hệ bằng truy vấn trong [đối soát lịch sử](HISTORICAL_DATA_RECONCILIATION.md).
