# Đối soát dữ liệu lịch sử

Đã chạy [truy vấn đối soát chỉ đọc](../db/reconcile_business_readonly.sql) trên PostgreSQL 18.6 cô lập. Script dùng REPEATABLE READ READ ONLY và xuất số đếm hoặc tổng tiền. Không có ID và thông tin người dùng trong kết quả đối soát. Không có snapshot được cấp phép từ production, staging hay pilot.

## Kết quả đã quan sát

| Lần chạy | Phạm vi | Kết quả |
|---|---|---|
| Baseline V1–V5 | Cơ sở dữ liệu kiểm thử sau khi test dọn fixture | 0 tenant, 0 hóa đơn. Các kiểm tra còn lại đều 0 vì phạm vi rỗng. |
| V1–V6, fixture có sai lệch cài sẵn | Application role, RLS, một tenant và hai hóa đơn | Sáu nhóm phát hiện đúng các sai lệch dự kiến. Fixture được dọn sau lần chạy. |

| Nhóm phát hiện trên fixture | Số ghi nhận |
|---|---:|
| Hóa đơn dư trùng ghi danh và nhãn kỳ đã chuẩn hóa | 1 |
| Hóa đơn đã thu thiếu ngày xác nhận | 1 |
| Điểm danh trước ngày bắt đầu ghi danh | 1 |
| Phụ huynh trùng số cần đối chiếu | 1 |
| Học viên trùng thông tin cần đối chiếu | 1 |
| Nhãn kỳ dạng tháng khác tháng đến hạn | 1 |

Các nhóm kiểm tra sai lệch còn lại trả 0 trên fixture. Tổng phải thu 212.501,00 đồng, chia thành 125.000,25 đồng đã thu và 87.500,75 đồng chưa thu. Khoản đã thu thiếu ngày vẫn nằm trong tổng theo trạng thái, nhưng cần gắn cờ khi xác minh tỷ lệ đóng đúng hạn. Nhãn kỳ khác tháng đến hạn và liên hệ trùng là tín hiệu rà soát, mỗi tín hiệu cần kiểm chứng với chứng từ hoặc hồ sơ gốc.

## Đối soát nguồn thực tế

Khi có snapshot hoặc quyền chỉ đọc được cấp phép, xác định phạm vi tenant với RLS trước khi diễn giải số đếm. Chạy truy vấn với `psql -X -v ON_ERROR_STOP=1 -f db/reconcile_business_readonly.sql`. Đối chiếu tổng theo hạn đóng với sổ thu và kiểm tra định nghĩa kỳ, trạng thái, ngày xác nhận cùng chủ dự án. Không suy số tiền phải thu lịch sử từ lịch lớp và mức phí hiện hành. Việc ghép hồ sơ, xác định hóa đơn chuẩn và hiệu chỉnh dữ liệu thuộc bước phê duyệt sau đối soát.
