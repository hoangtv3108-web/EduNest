# Báo cáo kiểm thử UI EduNest

Kiểm thử thực hiện với Chrome headless, Keycloak và PostgreSQL trong project Docker Compose dành riêng cho redesign. Bản cũ lấy từ image trước thay đổi UI. Bản mới chạy từ workspace qua Vite. Tài khoản và workbook dùng trong các ảnh chụp chỉ thuộc môi trường kiểm thử.

## Kết quả build và hồi quy

| Kiểm tra | Lệnh hoặc phạm vi | Kết quả |
|---|---|---|
| TypeScript | `npm run typecheck` | Thành công. |
| Frontend | `npm test -- --maxWorkers=2 --minWorkers=1 --testTimeout=20000` | 41/41 đạt trong 10 tệp kiểm thử. |
| Build frontend | `npm run build` với miền Keycloak kiểm thử | Build thành công. Trang tổng quan/Recharts là chunk riêng khoảng 112 kB gzip. |
| Backend, phân quyền và RLS | `mvn -B -f backend/pom.xml verify` với PostgreSQL thử nghiệm | 37/37 đạt, gồm 8 ca đối chiếu RLS với mô hình chỉ lọc ở ứng dụng và các test phân quyền theo vai trò |
| Cấu hình và mã nguồn | `docker compose config --quiet` cho dev/prod và `git diff --check` | Thành công. Repo chưa có lệnh lint riêng |
| Auth theme và vai trò | OpenID Connect, Keycloak theme, giáo viên và phụ huynh | Thành công với theme tiếng Việt, PKCE thật cho giáo viên/phụ huynh, lớp được phân công, dữ liệu học viên đã liên kết và điều hướng theo vai trò. |

## Luồng trình duyệt

- Xác thực trường đăng ký, đăng nhập bằng Keycloak PKCE thật, trạng thái tổng quan khi tenant chưa có dữ liệu. Trình đơn tài khoản đóng bằng Escape.
- Từ chối tệp sai định dạng, xem trước workbook có một dòng hợp lệ và một dòng lỗi, lọc lỗi, nhập dòng hợp lệ qua API và tìm lại học viên trong bảng.
- Tạo lớp, tạo buổi học, ghi danh, xác minh trạng thái điểm danh chưa chọn, đánh dấu có mặt rõ ràng và lưu qua API.
- Tính học phí, xác nhận thanh toán, lọc hóa đơn, đọc chi tiết trước/sau trong nhật ký, tải báo cáo tháng và hiển thị biểu đồ bằng số liệu PostgreSQL.
- Kiểm tra 8 tuyến quản trị ở 320, 768, 1280 và 1440px. Không có tràn ngang cấp trang trong 32 lượt; bảng có vùng cuộn riêng. Drawer di động mở và đóng bằng Escape. Kịch bản không ghi nhận ngoại lệ JavaScript không được xử lý.
- Audit lại mã và bundle production không tìm thấy dấu hiệu nạp demo. Unit test frontend kiểm tra bảng, phân trang/sắp xếp, loading/error/retry, tuyến bảo vệ và phản hồi thất bại khi lưu điểm danh.

## 21 kiểm tra HTTP giữa hai tenant thử nghiệm

Dùng JWT Keycloak của quản trị viên tenant B. Tenant A chứa dữ liệu đã tạo qua giao diện.

| Nhóm | Số ca | Kết quả |
|---|---:|---|
| Đọc danh sách học viên, học viên khả dụng, lớp, hóa đơn, hóa đơn theo lớp của A và lịch sử nhắc | 6 | Danh sách rỗng cho tenant B |
| API trung tâm hiện hành khi gửi mã A, tổng quan, audit log và báo cáo theo tháng | 4 | Header/tham số không thay tenant; chỉ có số liệu của B |
| Đọc chi tiết lớp, lịch của lớp và điểm danh của A | 3 | Từ chối hoặc không tìm thấy theo hợp đồng từng endpoint |
| Sửa lớp, tạo lịch riêng, lập lịch định kỳ, ghi danh, sửa trạng thái ghi danh, lưu điểm danh, sửa hóa đơn và tính học phí trên đối tượng A | 8 | Mọi yêu cầu đều bị từ chối |

## Phạm vi cần xác minh trên staging

Chưa đo thời gian hoàn thành điểm danh hay tải lớn theo mục tiêu NFR. Các kiểm tra focus, Escape, nhãn và màn hình nhỏ là kết quả kiểm thử cục bộ, chưa phải đánh giá đầy đủ WCAG 2.2 AA. Chưa kiểm tra thiết bị thật hoặc các trình duyệt khác. Chưa gửi SMTP/Zalo thật hoặc xác minh đường dẫn email khôi phục trên staging. Mã nghiệp vụ và config triển khai cần được đối chiếu với realm và dữ liệu thực của từng trung tâm trước phát hành.

Ảnh trước/sau và đường dẫn báo cáo nằm trong [báo cáo redesign](UI_REDESIGN_REPORT.md).

