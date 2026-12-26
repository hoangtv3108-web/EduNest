# EduNest Phase 7.5 — Quản lý học viên

Ngày 14/12/2026. Nhánh `feature/student-management-enhancement` được tạo từ mốc bàn giao CMP436 `28aaee7` và giữ các thay đổi chưa commit. Bản AWS Private Pilot tiếp tục chạy theo cấu hình đã nghiệm thu. [Mốc CMP436 DEMO FREEZE](CMP436_FINAL_PROJECT_SUMMARY.md)

## Hiện trạng và thay đổi

Trước Phase 7.5, trang Học viên có danh sách, tìm kiếm, phân trang và Import Excel. Backend có các API đọc cùng preview, import, giới hạn và biên nhận SHA-256. Tạo học viên thông qua Import Excel. Schema học viên có UUID, họ tên, ngày sinh, thời điểm tạo và liên kết phụ huynh tùy chọn. Ghi danh, điểm danh và hóa đơn có quan hệ riêng. Hóa đơn đi qua ghi danh, và các FK học viên cũ có hành vi cascade.

Trang Học viên hiện có bộ lọc trạng thái và lớp từng ghi danh, nút **Thêm học viên** cạnh **Nhập Excel**, và mở chi tiết qua tên học viên. Dialog dùng chung cho thêm/sửa, tự điền dữ liệu, yêu cầu xác nhận, khóa gửi lặp, hiện lỗi và cập nhật danh sách sau thành công. Chỉ bắt buộc tên. Ngày sinh và phụ huynh là tùy chọn. Xếp lớp sau bằng nghiệp vụ Lớp học. Các trường ngoài schema hiện hữu như mã kinh doanh, giới tính, địa chỉ và ghi chú được giữ ngoài phạm vi. Xuất Excel hồ sơ học viên chưa có nghiệp vụ sẵn. Xuất báo cáo học phí và audit tiếp tục dùng luồng riêng.

## API, schema và quy tắc nghiệp vụ

| API | Hành vi |
| --- | --- |
| `POST /api/hoc-vien` | Tạo hồ sơ và trả `201` cùng `Location` |
| `GET /api/hoc-vien/{id}` | Trả chi tiết, trạng thái, liên kết phụ huynh và thông tin điều kiện xóa/lưu trữ |
| `PUT /api/hoc-vien/{id}` | Cập nhật họ tên, ngày sinh và liên kết phụ huynh khi đủ điều kiện |
| `PATCH /api/hoc-vien/{id}/trang-thai` | Body `{"luuTru": true}` lưu trữ, `false` khôi phục |
| `DELETE /api/hoc-vien/{id}` | Trả `204` khi chưa có bản ghi ghi danh hoặc điểm danh, `409` nếu có lịch sử |
| `GET /api/hoc-vien?page=…` và `POST /api/hoc-vien/search` | Thêm tham số tùy chọn `luuTru`, `lopId`. Bộ lọc lớp tính cả lần ghi danh cũ. Từ khóa mang dữ liệu cá nhân tiếp tục gửi trong body |

- Tạo/sửa thủ công kiểm trùng theo tên không phân biệt hoa thường, ngày sinh và phụ huynh trong cùng tenant, gồm hồ sơ lưu trữ. Các lần ghi thủ công dùng cùng khóa tenant với Import Excel. Hai luồng dùng chung chuẩn hóa và kiểm tên/ngày sinh. Excel tiếp tục kiểm trùng trong tệp và kiểm biên nhận theo byte. Trường hợp học viên trùng tên có thể phân biệt bằng ngày sinh hoặc phụ huynh.
- Hồ sơ có lịch sử giữ liên kết phụ huynh để tránh chuyển phạm vi xem học phí và điểm danh. Nhập lại đúng liên hệ hiện hữu có thể dùng chung phụ huynh trong tenant. Chỉnh sửa học viên không sửa thông tin liên hệ dùng chung của phụ huynh.
- Kết thúc ghi danh đang học hoặc tạm nghỉ trước khi lưu trữ. Hồ sơ lưu trữ vẫn xem được với bộ lọc, bị loại khỏi tập học viên khả dụng và bị chặn khi ghi danh. Khôi phục hồ sơ không mở lại ghi danh cũ. Hóa đơn và điểm danh giữ nguyên khi sửa tên/ngày sinh hoặc lưu trữ.
- Migration V13 thêm `hoc_vien.luu_tru` mặc định `false`, thay cascade trên các FK trực tiếp từ ghi danh/điểm danh tới học viên bằng FK giữ tham chiếu, và thêm index truy vấn lịch sử. Các FK cùng tenant tiếp tục được validate. Audit ghi mã thao tác, UUID hồ sơ và trạng thái, không chép tên, ngày sinh hoặc liên hệ vào payload audit. RLS, JWT và RBAC tiếp tục lấy tenant từ phiên đã xác thực. Chỉ `CENTER_ADMIN` gọi các API quản lý; UUID ngoài tenant trả `404`.

## Kiểm thử có mục tiêu

| Phạm vi | Bằng chứng |
| --- | --- |
| PostgreSQL 18.7 cô lập | Flyway V1–V13 trên database mới. **33/33 test backend đạt** với PostgreSQL thật và Spring MockMvc, bao gồm hồ sơ học viên, portal và Excel, RLS và tính toàn vẹn schema, cùng các quy tắc nghiệp vụ liên quan. |
| Nâng cấp V12 → V13 | Chạy riêng SQL V13 trên fixture V12 có học viên, ghi danh và hóa đơn. Giữ nguyên ba bản ghi, trạng thái mặc định hoạt động và 4 FK hợp lệ không cascade. [Log nâng cấp](../evidence/phase75-student-management/v12-to-v13.txt) |
| CRUD và phân quyền | Tạo/sửa/đọc lại, validation, trùng trong tenant và cùng tên ở tenant khác, lưu trữ/khôi phục, từ chối đọc/sửa/lưu trữ/xóa chéo tenant, từ chối giáo viên/phụ huynh, xóa hồ sơ trống và audit. |
| Lịch sử và chức năng liên quan | Xóa bị chặn tại API và FK. Hóa đơn đã thanh toán và điểm danh còn nguyên. Dashboard, danh sách ghi danh và API học phí phản hồi. Tìm kiếm, phân trang, lọc lớp/trạng thái và loại khỏi tập ghi danh đã được kiểm. |
| Frontend | **6/6 test đạt, TypeScript đạt.** Test component kiểm thêm/sửa/khôi phục, chặn xác nhận lặp, reload danh sách, bộ lọc và biên nhận Excel sau timeout. Test shell kiểm số liệu dashboard từ API. Chrome local chạy giao diện frontend thật với API giả lập, thêm và reload trên desktop 900 px, sửa trên mobile 390 px. Sự bền vững trong DB được kiểm riêng qua các request GET kế tiếp ở backend. |

[Kết quả xác minh](../evidence/phase75-student-management/verification.txt) · [Ảnh trước, AWS CMP436](../evidence/aws-pilot-20261214/02-hoc-vien.jpg) · [Ảnh sau, desktop local](../evidence/phase75-student-management/after-desktop.jpg) · [Ảnh sau, mobile local](../evidence/phase75-student-management/after-mobile.jpg)

## File thay đổi

- Backend nghiệp vụ: `HocVienController.java`, `HocVienHoSoService.java`, `HocVienValidation.java`, `HocVienPageService.java`, `HocVienExcelService.java`, `GhiDanhService.java`, `HocVienRepository.java`, `HocVien.java`, `HocVienChiTietResponse.java`.
- Cơ sở dữ liệu: `V13__quan_ly_ho_so_hoc_vien.sql`.
- Frontend: `giaiDoan2Api.js`, `HocVienPage.jsx`, `HocVienDialog.jsx`, `architect.css`.
- Kiểm thử và bàn giao: `HocVienHoSoTest.java`, `HocVienPage.test.jsx`, báo cáo này, `RESUME_STATE.md` và thư mục bằng chứng Phase 7.5.

## Gate trước Phase 8

Cần backup dữ liệu AWS và xác minh restore ở môi trường tách biệt trước khi cập nhật bản AWS. Cần hoàn tất security gate tương ứng trước khi cấp quyền cho hai chủ trung tâm. Migration đã được kiểm trên database lab mới và fixture nâng cấp V12 dùng dữ liệu tổng hợp. Nâng cấp từ snapshot AWS vẫn chưa xác minh. Trong đợt này chưa phát hành gói mới, chưa triển khai AWS và chưa mời người dùng pilot.
