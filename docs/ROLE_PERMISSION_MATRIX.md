# Ma trận quyền EduNest

A là CENTER_ADMIN, T là TEACHER và P là PARENT. Quyền trong bảng là quyền tối đa của endpoint. RLS giới hạn tenant theo JWT hợp lệ. Các API đọc hồ sơ của phụ huynh và điểm danh giáo viên kiểm tra thêm người dùng hoặc tài nguyên.

| Phương thức | Tuyến API | Quyền | Kiểm tra bổ sung |
|---|---|---|---|
| GET | /api/hello | Công khai | Nội dung cố định |
| POST | /api/public/tenants | Công khai | DTO cố định, vai trò quản trị trung tâm mới do server chọn, giới hạn ingress |
| GET | /actuator/health | Công khai theo SecurityConfig | Chỉ báo trạng thái. Proxy quyết định tuyến có công khai ở host hay không |
| GET | /api/tenant/current | Đã xác thực | UUID từ JWT. Header và query không đổi tenant |
| GET | /api/tong-quan | A | Tổng hợp dưới RLS |
| GET | /api/hoc-vien và /api/hoc-vien/kha-dung-ghi-danh | A | Học viên và liên hệ trong cùng tenant |
| POST | /api/hoc-vien/excel/preview và /api/hoc-vien/excel/import | A | Kiểm tra nội dung, áp tenant giao dịch, biên nhận theo tenant |
| GET | /api/lop, /api/lop/{id} và /api/lop/{id}/buoi-hoc | A, T | T chỉ xem lớp được phân công |
| POST | /api/lop | A | ID giáo viên thuộc tenant và đúng vai trò |
| PUT, DELETE | /api/lop/{id} | A | Lớp thuộc tenant. DELETE giữ lớp có lịch sử |
| POST | /api/lop/{id}/buoi-hoc-thu-cong và /api/lop/{id}/sinh-buoi-hoc | A | Lớp, lịch và giáo viên trong tenant |
| GET | /api/ghi-danh/lop/{id} | A | Danh sách cùng tenant |
| POST | /api/ghi-danh | A | Lớp và từng học viên trong tenant |
| DELETE | /api/ghi-danh/{id} | A | Giữ lịch sử điểm danh và hóa đơn |
| PATCH | /api/ghi-danh/{id}/trang-thai | A | Hồ sơ cùng tenant |
| GET | /api/diem-danh/buoi-hoc/{id} | A, T | T phải được gán lớp |
| POST | /api/diem-danh | A, T | T phải được gán lớp và học viên phải thuộc danh sách của buổi |
| GET | /api/hoa-don | A | Danh sách và bộ lọc cùng tenant |
| POST | /api/hoa-don/tinh-hoc-phi | A | Lớp cùng tenant |
| PATCH | /api/hoa-don/{id}/trang-thai | A | Hóa đơn cùng tenant và kiểm tra phiên bản nếu được gửi |
| GET | /api/phu-huynh/diem-danh và /api/phu-huynh/hoa-don | P | JOIN theo tài khoản liên kết, JWT sub và tenant |
| POST | /api/nhac-no/chay-ngay và /api/nhac-no/chay-thu | A | Quét cùng tenant. Job tự động dùng giao dịch riêng |
| GET | /api/nhac-no/lich-su | A | Danh sách có giới hạn, người nhận đã che |
| GET | /api/bao-cao/doanh-thu và /api/bao-cao/chuyen-can | A | Tổng hợp cùng tenant |
| GET | /api/bao-cao/doanh-thu/xuat-excel | A | Xuất tổng và chi tiết cùng snapshot |
| GET | /api/audit-log và /api/audit-log/xuat | A | RLS, có giới hạn phân trang hoặc xuất |
| Khác | Tuyến chưa ánh xạ controller | Không có thao tác nghiệp vụ | Chuỗi lọc từ chối mặc định ngoài các nhóm đã khai báo. MVC không ánh xạ tuyến nghiệp vụ chưa triển khai |

React lọc điều hướng theo vai trò. Kiểm soát truy cập vẫn thực hiện tại Spring, service và PostgreSQL.
