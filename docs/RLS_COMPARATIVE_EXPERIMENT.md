# Thí nghiệm CH1 về PostgreSQL RLS

Câu hỏi nghiên cứu là liệu RLS có giữ cách ly tenant khi một truy vấn nghiệp vụ không áp điều kiện tenant đúng. Thiết kế dùng PostgreSQL 18.6 trên loopback, chỉ với ID sinh cho kiểm thử và hai bản ghi tổng hợp. Arm A dùng database thử riêng và bảng không có RLS. Arm B dùng database kiểm thử thứ hai và procedure RLS của EduNest. Cả hai dùng role runtime tương đương, cùng ID, cùng dữ liệu và cùng thao tác. Test dọn bảng riêng và rollback từng lần đo. Cấu hình đối chứng nằm trong test source.

## Kết quả

| Nhóm | Kịch bản | Chỉ lọc ứng dụng | Ứng dụng và RLS | Bằng chứng |
|---|---|---|---|---|
| Lọc đúng | Đọc đúng phạm vi A và cập nhật có điều kiện tenant cùng ID | 2/2 đúng | 2/2 đúng | Assertions đối chứng trong CrossTenantComparisonTest |
| Lọc thiếu hoặc sai | Tám tình huống K1–K8 | Chặn 0/8, lọt 8/8 | Chặn 8/8, lọt 0/8 | [Bảng kết quả từng tình huống](../evidence/phase4-security/ch1-results.md) |
| Chưa thực hiện trong phép đo | Các tình huống thuộc thiết kế trên | 0 | 0 | Cùng một test hoàn tất |

K1, K2, K3 và K8 khác nhau vì USING giới hạn hàng trả về hoặc hàng được đếm. K4 khác nhau vì WITH CHECK giới hạn tenant của hàng ghi mới. K5 và K6 khác nhau vì hàng trái tenant không thuộc tập có thể sửa hoặc xóa. K7 khác nhau vì không có tenant thì hàm policy cho NULL và điều kiện cách ly không đúng với hàng nào.

Chạy lại bằng `mvn -f backend/pom.xml -Dtest=CrossTenantComparisonTest test` với `DB_URL` và `EDUNEST_CH1_CONTROL_URL` trỏ tới hai database thử đã cấp quyền. Khi không có URL đối chứng, test CI dùng hai bảng thử trong một database. Lần Phase 4 đã chạy chế độ hai database. Mẫu đo đánh giá kiểm soát dòng với role runtime, không đại diện cho toàn bộ đường dẫn API hoặc các tài khoản có quyền bypass.
