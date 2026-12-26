# Design System EduNest

## Nhận diện

Dấu hiệu quyển sách mở đồng nhất trên thanh bên, màn hình xác thực và favicon. Giao diện sáng sử dụng nền lạnh, bề mặt trắng và điểm nhấn chàm. Khối chào dùng nền chàm đậm và họa tiết tĩnh. Minh họa xác thực dùng CSS và biểu tượng Lucide. Font Be Vietnam Pro tự phục vụ từ bundle với tập ký tự Latin và tiếng Việt. Số liệu tài chính dùng chữ số cùng độ rộng.

## Token

| Token | Giá trị | Dùng cho |
|---|---|---|
| Chủ đạo và hover | `#4F46E5`, `#4338CA` | CTA, focus, liên kết, điều hướng đã chọn |
| Chủ đạo nhạt và phụ | `#EEF2FF`, `#0D9488` | Bề mặt đang chọn và tín hiệu chuyên cần |
| Nền, mặt, viền | `#F8FAFC`, `#FFFFFF`, `#E2E8F0` | Workspace, bảng, card và phân cấp nội dung |
| Chữ | `#0F172A`, `#475569`, `#64748B` | Nội dung, mô tả và thông tin phụ |
| Trạng thái | `#16A34A`, `#D97706`, `#DC2626`, `#0284C7` | Thành công, chú ý, lỗi, thông tin. Badge dùng cặp nền nhạt và chữ đậm tương ứng |
| Khoảng cách | 4, 8, 12, 16, 20, 24, 32, 40, 48px | Nhịp giữa nhãn, trường, card và trang |
| Kiểu chữ | 26–32px tiêu đề, 20px mục, 15px card, 14px nội dung, 11–13px phụ, 23–34px KPI theo màn hình | Nhấn số liệu mà vẫn đọc được trên màn hình hẹp |

Token, trường nhập, trạng thái nút và bảng nằm trong `frontend/src/styles.css`. Bố cục ứng dụng và biến thể module nằm trong `frontend/src/styles/architect.css`.

## Thành phần và hành vi

- `PageHeader` trình bày breadcrumb, tiêu đề, mô tả và hành động chính. `Brand` tái sử dụng trên các màn hình xác thực và shell.
- `Card` và `KpiCard` dùng viền mảnh, số liệu nổi bật, nhãn rõ nguồn. Thiếu mẫu số hoặc dữ liệu dùng dấu gạch ngang và lời giải thích.
- `DataTable` có nhãn, tiêu đề cột, `aria-sort`, phân trang và vùng cuộn có thể lấy focus. Sàng lọc danh sách chỉ trên dữ liệu mà tenant và vai trò được phép truy cập.
- `ApiState` trình bày skeleton trong lúc tải hoặc thông báo lỗi với nút thử lại. `EmptyState` hướng dẫn thao tác khi API trả về rỗng.
- `ConfirmDialog` dùng modal HTML, giữ focus và hỗ trợ Escape. Dùng cho xóa lớp, hủy ghi danh, xác nhận thanh toán và quét nhắc học phí.
- Sidebar rộng 248px, thu gọn 72px, chuyển thành drawer tại 1023px. Giao diện có link bỏ qua điều hướng và chỉ báo focus. Màn hình điểm danh xếp trường theo dòng trên điện thoại. Animation nhẹ và có chế độ giảm chuyển động.
- Theme Keycloak kế thừa template chính thức để giữ luồng đăng nhập, quên mật khẩu và xác minh theo cấu hình realm. Theme chỉ áp dụng giao diện và bản dịch.
