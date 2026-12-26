# Ma trận kiểm thử cách ly tenant

## Hồi quy HTTP

21 tình huống từ Phase 3 được giữ trong `PortalDataTest.kiemTraLai21DuongDiCachLyTenant`. Baseline và hồi quy sau thay đổi đều chạy đủ 21 yêu cầu qua Chrome và JWT Keycloak thật. Hồi quy sau còn xác minh hai tenant đọc đồng thời đúng phạm vi. Với thao tác bị từ chối, bộ tích hợp xác minh trạng thái nguồn của ghi danh, điểm danh và hóa đơn.

| ID | Nghiệp vụ | Điều kiện đạt |
|---|---|---|
| 01 | Học viên | Danh sách rỗng trong tenant thứ hai |
| 02 | Học viên khả dụng | Danh sách rỗng |
| 03 | Lớp | Danh sách rỗng |
| 04 | Hóa đơn | Danh sách rỗng |
| 05 | Hóa đơn theo lớp | Bộ lọc ID lớp ngoài phạm vi trả rỗng |
| 06 | Nhắc phí | Lịch sử rỗng |
| 07 | Tenant hiện hành | Tenant theo JWT thắng header và query |
| 08 | Dashboard | Số liệu tenant trống bằng 0 |
| 09 | Audit | Tổng 0 |
| 10 | Doanh thu | Tổng hóa đơn 0 |
| 11 | Chi tiết lớp | Từ chối truy cập ID lớp ngoài phạm vi |
| 12 | Lịch lớp | Từ chối truy cập ID lớp ngoài phạm vi |
| 13 | Đọc điểm danh | Từ chối ID buổi ngoài phạm vi |
| 14 | Sửa lớp | Từ chối ID lớp ngoài phạm vi |
| 15 | Thêm buổi | Từ chối ID lớp ngoài phạm vi |
| 16 | Lập lịch | Từ chối ID lớp ngoài phạm vi |
| 17 | Tạo ghi danh | Từ chối ID lớp/học viên ngoài phạm vi |
| 18 | Trạng thái ghi danh | Từ chối ID ghi danh ngoài phạm vi |
| 19 | Ghi điểm danh | Từ chối ID lớp và học viên ngoài phạm vi |
| 20 | Xác nhận thanh toán | Từ chối ID hóa đơn ngoài phạm vi |
| 21 | Tính hóa đơn | Từ chối ID lớp ngoài phạm vi |
| 22 | Giáo viên xuất audit | 403 |
| 23 | Phụ huynh xuất audit | 403 |
| 24 | Giáo viên xuất doanh thu | 403 |
| 25 | Phụ huynh xuất doanh thu | 403 |
| 26 | Xóa lớp của tenant khác | Từ chối, giữ số lớp và hóa đơn |
| 27 | Xóa ghi danh của tenant khác | Từ chối, giữ ghi danh |
| 28 | Phụ huynh đọc hóa đơn sai tenant | Danh sách rỗng |
| 29 | Phụ huynh đọc học viên chưa liên kết cùng tenant | Danh sách rỗng |
| 30 | Giáo viên gọi API danh bạ | 403 |

22–30 nằm trong `PortalDataTest.gioiHanXuatVaQuanHeTheoTenantVaVaiTro`. Bộ kiểm tra hậu điều kiện xác minh số lớp, ghi danh và hóa đơn nguồn giữ nguyên, số audit không tăng.

## Bảo vệ ngoài lớp HTTP

| Kiểm tra | Điều kiện đạt | Test |
|---|---|---|
| Khóa ngoại | Liên kết học viên với phụ huynh ngoài tenant bị SQLSTATE 23503, không tạo học viên | TenantPoolAndSchemaTest |
| Pool | Một PID qua commit, rollback, A/B và danh sách job. GUC rỗng với giao dịch không tenant | TenantPoolAndSchemaTest |
| Role và FORCE RLS | Cả 12 bảng nghiệp vụ bật FORCE RLS. Runtime không DDL quản trị, bypass hoặc sửa/xóa/truncate audit trực tiếp | TenantPoolAndSchemaTest |
| Scheduler | Tenant sau vẫn chạy khi tenant trước lỗi. ThreadLocal được dọn | SchedulerTenantScopeTest |
| JWT | RSA tin cậy và claim đúng được nhận. Sai chữ ký, issuer, audience, loại, hạn, thời điểm hoặc thiếu claim được kiểm tra | ApiJwtConfigTest |
| Excel và CSV | UploadGuard, mẫu có dòng lỗi, xuất audit, dữ liệu dạng công thức được giữ dưới dạng chữ | UploadGuardTest, PortalDataTest, CsvWriterTest |
| Cô lập khi thiếu lọc | RLS chặn 8/8 trên dữ liệu tổng hợp | CrossTenantComparisonTest |

Các API dùng chung có kiểm tra qua MockMvc. Test JWT độc lập dùng ký RSA. Kết quả Chrome và giới hạn kiểm tra nằm trong [báo cáo Phase 4](PHASE_4_REPORT.md).
