# Audit nghiệp vụ Phase 3

Phạm vi gồm workspace đang có các thay đổi của hai giai đoạn trước. Không dùng kết quả cũ thay cho lần chạy lại. Đã đọc README, audit dữ liệu, bốn tài liệu UI, migration V1–V5, Compose dev/prod, CI, cấu hình Keycloak, lớp controller/DTO, service và repository. Không tìm thấy ADR hay OpenAPI độc lập trong cây repo. Production, staging và pilot không có thông tin cấp quyền truy cập trong yêu cầu.

## Ma trận truy vết

| UI hoặc nguồn | API và controller | Service/repository → PostgreSQL | Quyền và kết quả |
|---|---|---|---|
| Register, Login, Callback, Profile | POST /api/public/tenants, GET /api/tenant/current, Keycloak OIDC/PKCE | TenantRegistrationService → KeycloakAdminClient/TenantRepository → tenant, tai_khoan. AuthContext đọc claim phiên | Đăng ký công khai có giới hạn reverse proxy. Khu nghiệp vụ yêu cầu JWT và kiểm tra tenant. |
| Danh bạ, nhập Excel, tìm và lọc | /api/hoc-vien, /api/hoc-vien/kha-dung-ghi-danh, /api/hoc-vien/excel/{preview,import}, HocVienController | HocVienExcelService → POI, HocVienRepository, PhuHuynhRepository → hoc_vien, phu_huynh | Quản trị. UI lọc/phân trang dữ liệu API trong tenant. CRUD học viên/phụ huynh độc lập chưa có. |
| Lớp, phân công, lịch | /api/lop, /api/lop/{id}, /api/lop/{id}/{buoi-hoc,buoi-hoc-thu-cong,sinh-buoi-hoc}, LopController | LopService/PhamViGiaoVien → LopRepository/BuoiHocRepository → lop, tai_khoan, buoi_hoc | Quản trị ghi. API nhận ID giáo viên, form lớp hiện chưa có bộ chọn giáo viên. Giáo viên đọc lớp được gán. Chưa có tuyến sửa hoặc hủy từng buổi. |
| Ghi danh, nghỉ hoặc hủy | /api/ghi-danh, /api/ghi-danh/lop/{id}, /api/ghi-danh/{id}[/trang-thai], GhiDanhController | GhiDanhService → GhiDanhRepository, LopRepository, HocVienRepository → ghi_danh và các khóa FK | Quản trị. Có lịch sử ghi danh, chưa có thao tác chuyển lớp nguyên tử. |
| Điểm danh | GET /api/diem-danh/buoi-hoc/{id}, POST /api/diem-danh, DiemDanhController | DiemDanhService/PhamViGiaoVien → BuoiHocRepository, GhiDanhRepository, DiemDanhRepository → buoi_hoc, ghi_danh, diem_danh, audit | Quản trị và giáo viên được phân công. |
| Học phí/công nợ | GET /api/hoa-don, POST /api/hoa-don/tinh-hoc-phi, PATCH /api/hoa-don/{id}/trang-thai, HoaDonController | HocPhiService → khóa lớp, buổi, ghi danh, HoaDonHocPhiRepository → hoa_don_hoc_phi, audit | Quản trị. Trạng thái xác nhận toàn bộ và hoàn xác nhận. |
| Cổng phụ huynh | GET /api/phu-huynh/{diem-danh,hoa-don}, PhuHuynhController | JdbcClient nối tài khoản với phụ huynh/học viên theo JWT sub và tenant → điểm danh/hóa đơn | Phụ huynh. Hỗ trợ nhiều học viên được liên kết. |
| Nhắc phí | GET /api/nhac-no/lich-su, POST /api/nhac-no/chay-ngay và scheduler | NhacNoService → NhacNoRepository, Email/Zalo → hóa đơn, lịch sử nhắc | Quản trị hoặc tác vụ hệ thống theo từng tenant. |
| Tổng quan/báo cáo/xuất | /api/tong-quan, /api/bao-cao/{doanh-thu,chuyen-can}, /api/bao-cao/doanh-thu/xuat-excel | TongQuanController/BaoCaoService/XuatBaoCaoService → JDBC, POI → hóa đơn, điểm danh, danh sách lớp | Quản trị. Tháng tài chính theo hạn đóng; ngày theo múi giờ Việt Nam. |
| Kiểm toán | /api/audit-log, /api/audit-log/xuat | NhatKyKiemToanService và XuatBaoCaoService → nhat_ky_kiem_toan | Quản trị đọc/xuất. Application role không có quyền sửa/xóa nhật ký. |

## Phát hiện

| Mức | Hành vi được phát hiện |
|---|---|
| P0 | Xóa lớp theo FK cascade có thể mất hóa đơn, lịch sử nhắc và điểm danh. Hủy ghi danh khi chỉ có điểm danh làm biến mất dòng lịch sử khỏi bảng quản trị. |
| P1 | Hai bản sao bảng điểm danh cũ có thể ghi đè nhau. Hóa đơn cập nhật bằng optimistic lock nhưng xung đột thiếu phản hồi 409, UI cũng chưa gửi phiên bản đã đọc. |
| P1 | Excel thiếu kiểm tra tiêu đề và nhập lại cùng nội dung tạo thêm học viên. Hai lần nhập có thể cùng tạo phụ huynh hoặc chọn liên kết từ thông tin mâu thuẫn. |
| P1 | Kiểm tra lịch trùng trước khi lưu chỉ dùng truy vấn đọc. Hai yêu cầu đồng thời có thể tạo các khoảng giờ chồng lấn nhưng khác giờ bắt đầu. |
| P1 | Job nhắc đọc hóa đơn một lần rồi có thể gửi sau khi trạng thái đã thay đổi. Lỗi DB sau khi transport nhận gửi bị gộp vào lỗi transport. |
| P1 | Công thức đếm mọi buổi cho mọi ghi danh có rủi ro thu sai theo kỳ. Quy tắc phân bổ kỳ chưa được phê duyệt nên phải chặn việc áp dụng một cách tính mới lên dữ liệu lịch sử. |
| P1 | Chỉnh mức phí mỗi buổi trên lớp thiếu audit trước/sau. Thay đổi có thể làm lệch lần tính lại hóa đơn chưa thu. |
| P2 | API dùng tiền NUMERIC(12,2), nhưng UI làm tròn tiền hiển thị về số nguyên. Báo cáo tháng và dashboard dùng hai mẫu số khác nhau cho tỷ lệ đúng hạn. |
| P2 | Lỗi bất thường từ Keycloak khi đã có ID người dùng có thể bỏ qua bước bù trừ. Khi chưa có ID, kết quả từ xa bất định cần đối soát vận hành. |
