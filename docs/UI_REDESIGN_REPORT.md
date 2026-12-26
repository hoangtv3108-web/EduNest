# Báo cáo redesign EduNest

## Kết quả triển khai

`/app` là điểm vào mặc định sau xác thực. `/legacy` chuyển hướng đến workspace mới. Điều hướng được phân nhóm theo vai trò và tuyến đang có. Drawer di động và hộp xác nhận dùng dialog HTML, có hỗ trợ bàn phím. Topbar hiển thị tên trung tâm từ API và tên tài khoản từ JWT.

| Màn hình | Thay đổi |
|---|---|
| Đăng nhập và đăng ký | Nhận diện quyển sách mở, bố cục hai cột thu gọn trên mobile, trạng thái form và lỗi có nhãn. Keycloak dùng theme kế thừa với tiếng Việt cho các nhãn thông dụng và giữ PKCE |
| Tổng quan | Chào theo tài khoản, ngày theo hệ thống, hành động nhập học viên và báo cáo. KPI, lọc biểu đồ 3/6 tháng, lịch hôm nay, hóa đơn cần chú ý và lịch sử nhắc đều lấy dữ liệu thực |
| Học viên & phụ huynh | Danh bạ phân trang, tìm tên/liên hệ, sắp xếp. Nhập Excel hỗ trợ kéo thả, kiểm tra kích thước, xem trước từ server, lọc dòng lỗi và xác nhận nhập |
| Lớp, lịch, ghi danh | Bảng lớp, tìm kiếm, tạo/sửa/xóa, lập lịch thủ công và định kỳ, lọc tháng, điều hướng thẳng đến điểm danh. Ghi danh, nghỉ học và hủy ghi danh qua API hiện có |
| Lịch dạy và điểm danh | Giáo viên chọn lớp đã phân công, lọc lịch theo ngày/tuần/tháng. Giáo viên và quản trị dùng chung bảng điểm danh với tìm kiếm, số lượng từng trạng thái, thao tác hàng loạt do người dùng kích hoạt và phản hồi lưu từ backend |
| Học phí & hóa đơn | Tổng phải thu, đã thu và quá hạn từ hóa đơn. Tìm kiếm, lọc trạng thái, xác nhận phát sinh và ghi nhận thanh toán toàn bộ. Lỗi xung đột 409 tải lại danh sách |
| Nhắc phí | Lịch sử gửi thật, trạng thái và lỗi, xác nhận trước khi yêu cầu quét gửi |
| Báo cáo và kiểm toán | Bộ lọc kỳ, số liệu và thước tỷ lệ chuyên cần, xuất báo cáo, phân trang và lọc sự kiện. Chi tiết nhật ký trình bày trước/sau và làm nổi trường đã đổi |
| Cổng phụ huynh | Bảng học phí và điểm danh theo API liên kết tài khoản, dùng chung layout, typography, bảng và trạng thái truy xuất |

Xem [ma trận tuyến, API và vai trò](UI_UX_AUDIT.md), [Design System](DESIGN_SYSTEM.md) và [kết quả kiểm thử](TESTING_REPORT.md).

## Phạm vi và cấu hình

Mô hình tenant, schema, RLS, các DTO và thuật toán học phí dùng hợp đồng đang có. Frontend không nhận tenant do người dùng chọn. Nội dung workspace được đặt lại theo `tenant_id`, `sub` và vai trò của phiên. Các truy vấn hiển thị giữ dữ liệu trong bộ nhớ của màn hình. Xác thực tiếp tục qua Keycloak.

Realm đã tồn tại cần chọn theme `edunest` và cấu hình locale trong Realm settings, vì import khi khởi động chỉ áp dụng cho realm mới. Quên mật khẩu và xác minh email dùng cấu hình Keycloak/SMTP của môi trường triển khai. Chưa có API danh bạ giáo viên, phân công dựa trên danh bạ, CRUD học viên ngoài Excel, mã học viên nghiệp vụ, phòng học, thanh toán từng phần hoặc xác nhận đã nhận/đọc nhắc phí. UI triển khai theo nguồn dữ liệu thực tế của từng vai trò.

## Thay đổi tệp trong lượt redesign

**Trang và thành phần mới**

- `frontend/src/features/{students/HocVienPage,classes/LopHocPage,tuition/HocPhiPage}.jsx`
- `frontend/src/components/Brand.jsx`, `frontend/src/components/ui/ConfirmDialog.jsx`, `frontend/src/components/ui/EmptyState.tsx`
- `frontend/public/edunest.png`, `infra/keycloak-theme/edunest/login/`
- Bốn báo cáo trong `docs/` và ảnh giao diện thực tế trong `docs/img/`

**Tệp đã chỉnh sửa**

- `frontend/index.html`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/src/main.jsx`, `frontend/src/App.jsx`
- `frontend/src/styles.css`, `frontend/src/styles/architect.css`
- `frontend/src/auth/{AuthContext.jsx,tokenStore.js,tokenStore.test.js}`, `frontend/src/hooks/useApiData.ts`, `frontend/src/hooks/useSession.ts`
- `frontend/src/components/{AuthLayout,Field}.jsx`, `frontend/src/components/layout/{AppShell,Header,Sidebar}.tsx`, `frontend/src/components/layout/nav.ts`, `frontend/src/components/ui/{ApiState,DataTable}.tsx`
- `frontend/src/features/shell/{NewApp,NewApp.test}.tsx`, `frontend/src/features/dashboard/DashboardPage.tsx`, `frontend/src/features/teacher/GiaoVienPages.tsx`
- `frontend/src/pages/{LoginPage,BaoCaoAuditTab}.jsx`, `frontend/src/App.production.test.tsx`
- `docker-compose.yml`, `docker-compose.prod.yml` và hai tệp cấu hình realm Keycloak

**Tệp đã bỏ**

- `frontend/src/pages/DashboardPage.jsx`. Các thao tác của trang đã chuyển vào màn hình học viên, lớp, điểm danh, học phí và báo cáo theo route.
- Các thay đổi còn dở từ lượt audit dữ liệu thuộc [báo cáo audit trước](../PROJECT_AUDIT_REPORT.md).

## Ảnh trước và sau

Ảnh chụp từ trình duyệt trên môi trường kiểm thử cục bộ. Tổng quan đối chiếu dùng tenant vừa tạo.

| Màn hình | Trước | Sau |
|---|---|---|
| Đăng nhập | [Ảnh trước](img/ui-login-before.png) | [Ảnh sau](img/ui-login-after.png) |
| Tổng quan | [Ảnh trước](img/ui-dashboard-before.png) | [Ảnh sau](img/ui-dashboard-after.png) |


[Ảnh tổng quan có dữ liệu kiểm thử](img/ui-dashboard-populated.png) · [Ảnh điểm danh trên mobile](img/ui-attendance-mobile.png)

[Ảnh Keycloak với theme EduNest và locale tiếng Việt](img/ui-keycloak-after.png)
