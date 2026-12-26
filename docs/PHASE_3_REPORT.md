# Báo cáo Phase 3 EduNest

Ngày kiểm tra 06/12/2026 theo giờ Việt Nam. Phạm vi là workspace hiện tại và môi trường kiểm thử cô lập. Hệ thống hiện hỗ trợ đăng ký trung tâm, nghiệp vụ lớp và học viên, điểm danh, hóa đơn toàn phần, theo dõi công nợ, nhắc trước hạn, báo cáo và audit.

## Lỗi đã xử lý

| Mức | Phát hiện | Thay đổi |
|---|---|---|
| P0 | Xóa lớp có thể kéo theo mất dữ liệu lịch sử. | Chỉ xóa lớp chưa có lịch hoặc ghi danh. Ghi danh có lịch sử được giữ, lớp có thể chuyển sang Kết thúc. |
| P1 | Lưu điểm danh hoặc xác nhận hóa đơn từ hai bản cũ có thể ghi đè hoặc trả lỗi chung. | Khóa bản ghi khi cập nhật, gửi phiên bản từ UI, trả 409 cho xung đột và bỏ qua yêu cầu lặp cùng kết quả. |
| P1 | Tính lại hóa đơn có thể chọn nhầm giữa các bản lịch sử cùng kỳ. | Tra cứu theo nhãn kỳ chuẩn hóa, chặn kết quả mơ hồ, bảo toàn hóa đơn đã thu. |
| P1 | Cùng một tệp Excel có thể nhập lặp, dữ liệu tiêu đề sai vẫn được đọc. | Kiểm tra cấu trúc và lỗi từng dòng, giữ biên nhận theo tenant và tệp, từ chối phụ huynh có thông tin mâu thuẫn. |
| P1 | Lịch đồng thời có thể lọt các khoảng chồng lấn. | Kiểm tra dưới khóa lớp và giáo viên. Lịch định kỳ rollback nếu không đủ số buổi trong phạm vi tìm kiếm hiện hành. |
| P1 | Job có thể dựa vào trạng thái hóa đơn cũ. | Kiểm tra lại hóa đơn dưới khóa trước khi gửi, tách lỗi ghi DB và lỗi nhà cung cấp. |
| P1 | Đổi mức phí mỗi buổi thiếu dấu vết. | Audit lưu lớp, người thực hiện và mức phí trước/sau trong cùng giao dịch. Không phát sinh audit khi mức phí giữ nguyên. |
| P2 | Báo cáo Excel có thể lấy tổng hợp và chi tiết ở hai thời điểm. UI giấu số lẻ. | Xuất trong cùng snapshot, hiển thị đến hai chữ số thập phân và ghi rõ mẫu số báo cáo. |
| P2 | Có nhánh lỗi Keycloak bỏ qua bù trừ khi đã biết ID. | Thực hiện bù trừ qua ID đã biết và giảm chi tiết lỗi nhạy cảm trong log. |

Công thức học phí theo kỳ vẫn là rủi ro P1 cần chủ dự án quyết định. Không có kỳ thu được cấu trúc hóa trong schema. Cách tính đang dùng là tổng số buổi đã lập lịch của lớp nhân mức phí hiện hành cho từng hồ sơ ghi danh. Chưa có cơ sở để áp dụng một công thức khác hoặc xác nhận số dư lịch sử.

## Kiểm thử và đối soát

| Kiểm tra | Trước thay đổi | Sau thay đổi |
|---|---|---|
| Backend Maven verify | 37 PASS, 0 FAIL, 0 SKIPPED | 44 PASS, 0 FAIL, 0 SKIPPED trên PostgreSQL 18.6, Flyway V6. JAR đóng gói thành công sau khi dừng tiến trình smoke test đang giữ tệp trên Windows |
| Frontend Vitest | 41 PASS, 0 FAIL, 0 SKIPPED khi chạy lại. Lần đầu 40 PASS và 1 timeout | 41 PASS, 0 FAIL, 0 SKIPPED |
| TypeScript và Vite build | Thành công | Thành công |
| JAR cục bộ | Test qua Spring Boot và PostgreSQL | Health HTTP 200, API tổng quan không bearer trả 401. Chỉ tắt health check SMTP cho tiến trình cô lập |
| Chrome và PKCE | Có bằng chứng qua realm cô lập ở Phase 2 | Chrome chạy bản build cho các tuyến công khai và PKCE. Với stack cô lập, Chrome thực hiện đăng ký, đăng nhập, nhập Excel, tạo lớp/lịch, ghi danh, điểm danh, học phí, audit, xuất báo cáo Excel và 32 kiểm tra responsive. Xác nhận đăng xuất ở Keycloak kết thúc phiên SSO, route legacy được kiểm tra cả trước và sau khi có phiên |
| Cách ly tenant | Bộ 21 tình huống qua trình duyệt có bằng chứng ở Phase 2 | 21/21 qua Chrome và JWT Keycloak thật. 21/21 qua MockMvc với PostgreSQL RLS |
| Đối soát lịch sử | DB thử nghiệm rỗng | Sáu nhóm sai lệch được phát hiện trên fixture có dữ liệu. Chưa có snapshot dữ liệu thực tế |

Chi tiết từng kiểm tra ở [ma trận kiểm thử](BUSINESS_TEST_MATRIX.md) và [kết quả đối soát](HISTORICAL_DATA_RECONCILIATION.md). Compose dev và prod đã kiểm tra cú pháp với biến cấu hình mẫu. Docker Linux Engine trả 500. Luồng chạy thật dùng PostgreSQL và Keycloak 24.0.5 độc lập cùng JAR và Vite cục bộ. Các file theme hiện có vẫn được mount vào hai Compose và hai realm đều khai báo theme `edunest` cùng PKCE S256. Màn hình định danh có chữ EduNest từ tên realm, CSS theme hiện không chứa tệp logo riêng.

## Tệp thay đổi

| Khu vực | Tệp trong phạm vi Phase 3 |
|---|---|
| Backend nghiệp vụ | `LopService`, `GhiDanhService`, `DiemDanhService`, `HocPhiService`, `HocVienExcelService`, `PhamViGiaoVien`, `NhacNoService`, `XuatBaoCaoService`, `KeycloakAdminClient` |
| Backend hợp đồng và truy vấn | `HoaDonController`, `ApiLoiAdvice`, `HanhDongKiemToan`, entity `DiemDanh`, DTO và repository liên quan đến lớp, lịch, ghi danh, điểm danh, học phí, phụ huynh và nhắc phí |
| PostgreSQL | [Migration V6](../backend/src/main/resources/db/migration/V6__phien_ban_diem_danh_va_bien_nhan_excel.sql) và [SQL đối soát](../db/reconcile_business_readonly.sql) |
| Frontend | `giaiDoan2Api.js`, `GiaoVienPages.tsx`, `LopHocPage.jsx`, `HocPhiPage.jsx`, `BaoCaoAuditTab.jsx`, `format.ts` |
| Kiểm thử | `PortalDataTest.java`, `Phase3UnitTest.java`, `format.test.ts` |
| Tài liệu | Audit nghiệp vụ, quy tắc hiện hành và quy tắc chờ xác nhận, toàn vẹn dữ liệu, đối soát, ma trận kiểm thử và báo cáo này |

## Điều kiện còn mở

- Chủ dự án xác nhận phạm vi kỳ và đối tượng tính phí, biểu phí theo ngày hiệu lực, nghỉ hoặc chuyển lớp, thu một phần, hoàn tiền, điều chỉnh chứng từ và KPI. [Danh sách quyết định](BUSINESS_RULES_PENDING.md)
- Cần snapshot được cấp quyền và sổ thu để khép đối soát tài chính lịch sử. Xử lý những dòng nghi trùng hoặc sai lệch phải có phê duyệt riêng.
- Các client API cũ tiếp tục gửi được yêu cầu không có phiên bản. Kiểm tra ghi đè từ bản cũ áp dụng cho client gửi phiên bản đã đọc, gồm giao diện hiện tại.
- Nhắc phí qua SMTP/Zalo thật và phục hồi khi nhà cung cấp đã nhận nhưng DB rollback chưa được kiểm thử. Trường hợp Keycloak tạo thành công nhưng mất response vẫn cần đối soát vận hành.
- Form lớp chưa có bộ chọn giáo viên. API hỗ trợ phân công bằng ID và từ chối lịch xung đột. Chưa có thao tác sửa hoặc hủy từng buổi trên giao diện.
- Phase 4 ưu tiên xác minh ràng buộc quan hệ chéo tenant ở DB, hợp đồng phiên bản của client cũ, chống lặp giao dịch thanh toán và đối soát luật lịch sử sau khi chủ dự án chốt.

Các điều kiện nghiệm thu yêu cầu dữ liệu lịch sử thực và quyết định tài chính vẫn mở. Không triển khai production, không thay đổi realm production, không gửi nhắc phí thật, không commit hoặc push.
