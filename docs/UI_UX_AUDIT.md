# Audit giao diện EduNest

EduNest dùng React 18, React Router, Recharts, Lucide, Vite và CSS. `App` bảo vệ tuyến bằng phiên Keycloak OIDC/PKCE. `NewApp` chọn màn hình theo vai trò; `AppShell` đọc trung tâm từ API rồi hiển thị điều hướng và nội dung. `DashboardPage.jsx` gom sáu luồng quản trị; `BaoCaoAuditTab.jsx` điều phối báo cáo, nhắc phí và nhật ký. Các cổng giáo viên, phụ huynh có màn hình riêng. Request nghiệp vụ đi qua `api/http.js` với Bearer token; backend áp quyền API và PostgreSQL RLS theo tenant lấy từ JWT.

## Bảng đối chiếu trước redesign

| Màn hình | Vai trò | API và phạm vi |
|---|---|---|
| Đăng nhập, đăng ký | Công khai | Keycloak authorization code + PKCE, `POST /api/public/tenants` |
| Trình đơn, danh tính và trung tâm | Phiên hợp lệ | Claim danh tính/vai trò và `GET /api/tenant/current` |
| Tổng quan, cảnh báo | CENTER_ADMIN | `GET /api/tong-quan`, `GET /api/hoa-don`, `GET /api/nhac-no/lich-su` |
| Học viên, phụ huynh, Excel | CENTER_ADMIN | `GET /api/hoc-vien`, `POST /api/hoc-vien/excel/{preview,import}`. DTO có tên, liên hệ, ngày sinh; API hiện thiếu CRUD hồ sơ từng người và lịch sử cá nhân cho quản trị |
| Lớp, lịch, ghi danh | CENTER_ADMIN | `/api/lop`, `/api/lop/{id}`, `/api/lop/{id}/{buoi-hoc,buoi-hoc-thu-cong,sinh-buoi-hoc}`, `/api/hoc-vien/kha-dung-ghi-danh`, `/api/ghi-danh` và các tuyến ghi danh hiện có |
| Lịch dạy, điểm danh | TEACHER và CENTER_ADMIN | `GET /api/lop`, `GET /api/lop/{id}/buoi-hoc`, `GET /api/diem-danh/buoi-hoc/{id}`, `POST /api/diem-danh`. Backend giới hạn giáo viên theo phân công |
| Học phí | CENTER_ADMIN | `GET /api/hoa-don`, `POST /api/hoa-don/tinh-hoc-phi`, `PATCH /api/hoa-don/{id}/trang-thai`. Backend hỗ trợ xác nhận thanh toán toàn bộ hoặc hoàn xác nhận |
| Nhắc phí | CENTER_ADMIN | `GET /api/nhac-no/lich-su`, `POST /api/nhac-no/chay-ngay`. Nhật ký phản ánh kết quả từng lần gửi |
| Báo cáo, xuất Excel | CENTER_ADMIN | `GET /api/bao-cao/{doanh-thu,chuyen-can}`, `GET /api/bao-cao/doanh-thu/xuat-excel` |
| Nhật ký kiểm toán | CENTER_ADMIN | `GET /api/audit-log`, `GET /api/audit-log/xuat` có bộ lọc thời gian và hành động |
| Cổng phụ huynh | PARENT | `GET /api/phu-huynh/{diem-danh,hoa-don}` chỉ đọc dữ liệu liên kết của tài khoản đã xác thực |

Các thực thể nghiệp vụ gồm lớp, buổi học, ghi danh, học viên, phụ huynh, điểm danh, hóa đơn, nhật ký nhắc phí và kiểm toán. Phạm vi UI theo hợp đồng đang chạy: ba vai trò; cấu hình và liên kết tài khoản do quy trình quản trị hệ thống xử lý. Màn hình dành riêng cho học viên, quản lý tài khoản, lịch phòng, thu từng phần và lịch sử nhận/đọc thông báo chưa có nguồn API phù hợp.

## Vấn đề ghi nhận

- Tuyến mặc định chở quản trị viên sang giao diện legacy. Giao diện có hai bộ CSS với reset nút khác nhau, khiến màn hình được nhúng mất một số màu và spacing.
- Sidebar gom chung mọi nghiệp vụ; topbar dành phần lớn chiều ngang cho khoảng trắng. Drawer di động thiếu giới hạn focus và hỗ trợ Escape.
- Các bảng quản trị rộng đứng trực tiếp trong card, thiếu vùng cuộn riêng. Số 0 và trạng thái rỗng có thể xuất hiện trong lúc tải danh sách.
- Excel, tạo lớp và phát sinh học phí hiển thị biểu mẫu lớn trước danh sách chính. Chi tiết audit chủ yếu là JSON thô.
- Thông tin điểm danh giáo viên khó quét nhanh trên điện thoại; số dòng chưa điểm danh và thay đổi chờ lưu thiếu tín hiệu.
- Mã nghiệp vụ đọc dữ liệu từ API; fixture chỉ dùng kiểm thử. Xem thêm [audit dữ liệu](../PROJECT_AUDIT_REPORT.md).
