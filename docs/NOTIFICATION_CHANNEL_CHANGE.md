# Ghi nhận thay đổi kênh thông báo

EduNest chuyển từ Email và Zalo ZNS sang SMS ưu tiên và Email dự phòng. Mục tiêu là gửi thông báo nghiệp vụ với số di động đã xác minh, giảm phụ thuộc ứng dụng bên thứ ba và theo dõi trạng thái, số segment, chi phí và giới hạn theo trung tâm.

Adapter ZNS, cấu hình và biến triển khai ZNS đã được gỡ. Mã kênh cũ vẫn được nhận diện trong lịch sử chỉ đọc. Migration V3–V7 và dữ liệu lịch sử giữ nguyên, gồm những tài liệu mô tả giai đoạn trước. Tên cột `sdt_zalo` và trường tương thích `sdtZalo` hiện chỉ mang số điện thoại đã lưu, không điều hướng gửi qua dịch vụ Zalo.

SMS có thể xuất hiện trên màn hình khóa tùy thiết bị và không luôn được giao. Chi phí phụ thuộc nhà mạng, Brandname, hợp đồng và segment. Chuyển đổi không thay quy tắc tính học phí đang chờ xác nhận. Cần chủ dự án và giảng viên xác nhận thay đổi đề cương, tiêu chí đánh giá và chi phí vận hành trước khi cập nhật bản chính thức.

Chủ dự án thu hồi token ZNS hoặc vô hiệu hóa tích hợp tại bảng quản trị của tài khoản cũ. Kiểm tra secret store và biến môi trường của các môi trường được cấp phép, dọn các khóa cũ theo quy trình xoay bí mật. Không đưa giá trị credential vào ticket, báo cáo hoặc chat.
