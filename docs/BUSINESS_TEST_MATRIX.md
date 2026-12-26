# Ma trận kiểm thử nghiệp vụ Phase 3

| Module | Test Case | Expected Result | Actual Result | Evidence | Status |
|---|---|---|---|---|---|
| Baseline | Maven verify trên V1–V5 | Bộ test hiện hành đạt | 37 PASS, 0 FAIL, 0 SKIPPED | Maven Surefire | PASS |
| Baseline | Typecheck, Vitest và Vite build | Biên dịch và các test giao diện đạt | 41 PASS ở lần chạy lại. Lần đầu 40 PASS và 1 timeout CallbackPage khi chạy đồng thời với các tiến trình khác | `npm test -- --maxWorkers=1 --minWorkers=1 --testTimeout=45000` | PASS khi chạy lại |
| Đăng ký | Trùng email, DB lỗi khi đã tạo người dùng | Từ chối trùng và bù trừ khi DB lỗi | Test Java đạt với dependency giả. Đăng ký 201 và đăng nhập thật cũng đạt trên realm cô lập | `TenantRegistrationTest`, Chrome + Keycloak | PASS |
| Lớp | Xóa lớp có lịch hoặc ghi danh | Từ chối và giữ dữ liệu | 409. Hóa đơn còn nguyên | `baoToanLichSuKhiXoaLopVaHuyGhiDanh` | PASS |
| Lịch | Phân công giáo viên đã có lịch, tạo buổi trùng giờ và giờ liền kề | Chặn giao nhau, cho phép chạm biên | 409 khi phân công trùng và khi thêm buổi giao nhau. 201 khi thêm đúng giờ kết thúc | `chongXungDotLichCungGiaoVienVaChoPhepGioLienKe` | PASS |
| Ghi danh | Hủy ghi danh chỉ có điểm danh | Chuyển Đã nghỉ và giữ điểm danh | 204, dữ liệu ghi danh và điểm danh còn nguyên | `baoToanLichSuKhiXoaLopVaHuyGhiDanh` | PASS |
| Điểm danh | Hai người lưu khác nhau từ phiên bản 0 | Một cập nhật thành công, bản còn lại bị từ chối | 200 và 409, phiên bản tăng thành 1 | `diemDanhDongThoiChanBanCuVaRollbackCaLo` | PASS |
| Điểm danh | Một dòng mới và một dòng phiên bản cũ trong batch | Cả batch không lưu | 409, không thêm dòng mới | `diemDanhDongThoiChanBanCuVaRollbackCaLo` | PASS |
| Học phí | Hai lượt tính đồng thời cùng kỳ | Chỉ có một hóa đơn, giữ đúng số lẻ | Hai 200, một hóa đơn 100.000,25 đồng | `haiLanTinhVaHaiLanXacNhanDongThoiChiGhiMotLan` | PASS |
| Học phí và audit | Sửa mức phí mỗi buổi, gửi lại cùng giá trị rồi gửi giá âm | Audit có người thực hiện, đối tượng và hai mức phí. Chỉ thao tác đổi thành công tạo audit | Một bản audit, giá âm trả 400 | `suaHocPhiMoiBuoiGhiNguoiThucHienVaGiaTriTruocSau` | PASS |
| Học phí và audit | Xác nhận đồng thời, sau đó hoàn xác nhận bằng bản cũ | Một audit, không hoàn bằng bản cũ | Hai 204, một audit mới, thao tác dùng bản cũ trả 409 | `haiLanTinhVaHaiLanXacNhanDongThoiChiGhiMotLan` | PASS |
| Học phí | Tính lại hóa đơn đã thu | Giữ số tiền và hạn | Giữ 150.000 đồng và hạn cũ | `tinhLaiKhongDoiHoaDonDaThanhToanHoacTaoTrungKy` | PASS |
| Thu một phần, hoàn tiền | Thay đổi số dư theo giao dịch | Cần bộ quy tắc được duyệt | Schema chưa có sổ thanh toán | [Quy tắc chờ xác nhận](BUSINESS_RULES_PENDING.md) | BLOCKED |
| Excel | Nhập tệp lỗi một phần, gửi cùng tệp đồng thời | Một dòng hợp lệ và một biên nhận | PostgreSQL có một học viên mới, một biên nhận | `mauExcelDocDuocVaChiNhapDongHopLe` | PASS |
| Tổng quan và cổng người dùng | Dữ liệu có sẵn, dữ liệu rỗng, vai trò và lớp được gán | KPI đúng, giới hạn phạm vi học viên/lớp | Đạt trên fixture có hóa đơn, điểm danh và hai lớp | `PortalDataTest`, `AccessControlTest` | PASS |
| Nhắc phí | Chống gửi trùng, kênh thiếu cấu hình | Bỏ qua lần đã gửi, kênh lỗi không ghi thành công | Đạt với kênh giả hoặc thiếu cấu hình | `Phase3UnitTest`, `MissingProviderTest` | PASS |
| Nhắc phí | Hóa đơn đổi số tiền hoặc đã thu từ lúc quét | Bỏ qua dữ liệu đã thay đổi và hóa đơn 0 đồng | Repository trả false hoặc danh sách rỗng trên PostgreSQL | `nhacNoBoQuaHoaDonDaDoiHoacKhongCoKhoanPhaiThu` | PASS |
| Đối soát | Tìm sai lệch lịch sử qua truy vấn chỉ đọc | Phát hiện nhóm sai lệch đã cài | 6 nhóm phát hiện có kết quả | [Kết quả đối soát](HISTORICAL_DATA_RECONCILIATION.md) | PASS trên fixture |
| Báo cáo | Xuất Excel doanh thu từ phiên Keycloak | HTTP 200 và nội dung XLSX thật | Header spreadsheetml và chữ ký tệp ZIP đạt | Chrome và API xuất Excel | PASS |
| Chrome | Bản Vite build, trang công khai 320 px, route bảo vệ, redirect PKCE | Trang vừa khung, form xác thực, route yêu cầu phiên, code challenge S256 | Đạt trên Chrome headless. Yêu cầu chuyển hướng được kiểm tra trước khi gửi đến realm | Vite preview và Playwright | PASS |
| Keycloak | Đăng nhập, lỗi mật khẩu, responsive và PKCE trong realm chạy thật | Luồng đầy đủ qua trình duyệt | Keycloak 24.0.5 chạy trực tiếp với realm cô lập. Chrome kiểm tra nhận diện theme, credential sai, chiều rộng 320 px và đăng nhập với PKCE | Chrome, Keycloak cục bộ, Compose và hai realm JSON | PASS |
| Keycloak | Đăng xuất SSO và legacy | Legacy chuyển về ứng dụng khi đã đăng nhập. Xác nhận đăng xuất kết thúc SSO và yêu cầu đăng nhập mới | Điều hướng, xóa phiên cục bộ, chặn /app và quay lại form Keycloak đều đạt | Chrome và Keycloak 24.0.5 | PASS |
| Giao diện | Bảo vệ route, danh sách, phân trang, bộ lọc, lỗi API, PKCE callback | Test component và route đạt | Bộ Vitest đạt. Chrome hoàn tất nhập Excel, tạo lớp/lịch, ghi danh, điểm danh, hóa đơn, thanh toán, audit, báo cáo và 32 kiểm tra responsive | `App.production.test.tsx`, `NewApp.test.tsx`, `DataTable.test.tsx`, `http.test.js`, `CallbackPage.test.jsx` | PASS |
| Production | Đối chiếu sổ thu và lịch sử dữ liệu | Có nguồn thật và quyền chỉ đọc | Chưa có nguồn được cấp phép | [Kết quả đối soát](HISTORICAL_DATA_RECONCILIATION.md) | BLOCKED |

## 21 kiểm tra cách ly tenant

Đã chạy lại bộ 21 tình huống Phần 2 qua Chrome, JWT phát bởi Keycloak 24.0.5 và PostgreSQL 18.6. Cùng 21 tình huống được đưa vào hồi quy Spring MockMvc với JWT kiểm thử và RLS PostgreSQL. Sáu danh sách trả 200 rỗng. Tenant hiện tại vẫn là tenant của JWT dù header và tham số chỉ sang tenant khác. Tổng quan, audit và báo cáo không chứa dữ liệu nguồn. Mười một yêu cầu dùng ID ngoài phạm vi trả 400, 403 hoặc 404. Ghi danh, điểm danh và hóa đơn của tenant nguồn giữ trạng thái cũ.

| # | Yêu cầu của tenant B dùng dữ liệu hoặc ID tenant A | Kết quả |
|---:|---|---|
| 1 | Danh sách học viên | Rỗng |
| 2 | Học viên có thể ghi danh | Rỗng |
| 3 | Danh sách lớp | Rỗng |
| 4 | Danh sách hóa đơn | Rỗng |
| 5 | Hóa đơn lọc theo ID lớp A | Rỗng |
| 6 | Lịch sử nhắc | Rỗng |
| 7 | Tenant hiện tại với header và tham số giả ID tenant A | Trả tenant B |
| 8 | Tổng quan | 0 học viên, 0 lớp mở |
| 9 | Audit | Tổng 0 |
| 10 | Báo cáo tháng | 0 hóa đơn |
| 11 | Đọc lớp A | Từ chối |
| 12 | Đọc lịch lớp A | Từ chối |
| 13 | Đọc điểm danh buổi A | Từ chối |
| 14 | Sửa lớp A | Từ chối |
| 15 | Tạo buổi thủ công cho lớp A | Từ chối |
| 16 | Lập lịch định kỳ cho lớp A | Từ chối |
| 17 | Tạo ghi danh dùng ID lớp và học viên A | Từ chối |
| 18 | Đổi trạng thái ghi danh A | Từ chối |
| 19 | Ghi điểm danh cho buổi và học viên A | Từ chối |
| 20 | Xác nhận thanh toán hóa đơn A | Từ chối |
| 21 | Tính học phí lớp A | Từ chối |

Bằng chứng nằm ở `kiemTraLai21DuongDiCachLyTenant` trong [PortalDataTest](../backend/src/test/java/com/edunest/backend/security/PortalDataTest.java). Lần chạy Chrome của Phase 3 tái sử dụng các yêu cầu HTTP của Phần 2 với dữ liệu tạo mới trong realm cô lập.
