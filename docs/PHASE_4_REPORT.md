# Báo cáo Phase 4 EduNest

Ngày kiểm tra 06/12/2026 theo giờ Việt Nam. Phạm vi kiểm thử là workspace và PostgreSQL/Keycloak cục bộ với dữ liệu tổng hợp. Đã kiểm tra kiến trúc JWT, quyền endpoint và đối tượng, tenant context, RLS, database role, dùng lại connection, nhập/xuất Excel, cache, job và cấu hình triển khai.

## Trước và sau

| Metric | Before Phase 4 | After Phase 4 | Evidence |
|---|---|---|---|
| Backend | 44 PASS, 0 FAIL, 0 SKIPPED | 60 PASS, 0 FAIL, 0 SKIPPED | Maven clean verify, PostgreSQL 18.6 |
| Frontend | 41 PASS, 0 FAIL, 0 SKIPPED | 42 PASS, 0 FAIL, 0 SKIPPED | Vitest, thêm ca refresh đến sau logout |
| Build | JAR, TypeScript và Vite đạt | JAR, TypeScript và Vite đạt | Maven và npm |
| Cách ly qua API | 21 tình huống | 30 điều kiện qua MockMvc, gồm 21 hồi quy | PortalDataTest |
| Chrome và Keycloak | 21/21 kịch bản tenant | 21/21 trên realm import mới, hai tenant truy vấn đồng thời, 32 kiểm tra responsive và đăng xuất SSO đạt | [Bằng chứng](../evidence/phase4-security/verification.md) |
| JWT | Chữ ký, thời gian, issuer và tenant ở filter | Audience API, loại access token, sub và hạn dùng bắt buộc. Có test ký RSA | ApiJwtConfigTest |
| RLS | 12 bảng có FORCE, FK theo ID đơn | 12 bảng FORCE, 10 FK tổ hợp thêm. Procedure RLS giới hạn quyền | Catalog PostgreSQL và V7 |
| CH1 | Hai bảng thử, RLS chặn 8/8 | Hai database thử. RLS chặn 8/8, lọc ứng dụng với lỗi cài sẵn chặn 0/8. Hai kịch bản lọc đúng đạt ở cả hai cấu hình | CrossTenantComparisonTest |
| OSV trên JAR | 8/58 tọa độ Maven có advisory | 4/58 tọa độ có advisory. Mẫu Keycloak 24.0.5 có advisory ở 3/3 tọa độ | [Kết quả OSV](../evidence/phase4-security/osv-runtime.json) |
| npm audit | 6 cảnh báo, trong đó 2 critical và 1 high | 0 cảnh báo trong lần audit sau | npm 11.11.0 và registry |
| Docker và reverse proxy | Compose cấu hình dev/prod kiểm tra được | Compose cú pháp đạt. Smoke Nginx Windows với Vite build, Keycloak và PostgreSQL đạt. Docker Engine không mở pipe, chưa build image hay chạy Caddy/TLS thật | docker compose config và [bằng chứng](../evidence/phase4-security/verification.md) |

## Phát hiện và sửa

P1 gồm audience JWT chưa được bắt buộc, quan hệ FK thiếu phạm vi tenant, phản hồi refresh có thể ghi token lại sau logout và chuỗi công cụ frontend có advisory. Thay đổi bổ sung gồm thu hẹp thông tin health và log job, gắn rõ ngữ cảnh rỗng cho giao dịch hệ thống, giới hạn Excel, bảo vệ dữ liệu chữ dạng công thức trong CSV và loại query callback OIDC khỏi access log Nginx.

Spring Boot được nâng trong dòng 3.5 từ 3.5.0 lên 3.5.16. Đây là bản OSS cuối của dòng này. Việc chuyển nhánh hoặc chọn hỗ trợ thương mại cần quyết định vòng đời riêng. [Thông báo của Spring](https://spring.io/blog/2026/06/25/spring-boot-3-5-16-available-now/)

| Khu vực | Tệp thay đổi chính trong Phase 4 |
|---|---|
| JWT và danh tính | `ApiJwtConfig.java`, `SecurityConfig.java`, `TenantContextFilter.java`, hai cấu hình realm |
| Cách ly PostgreSQL | `TenantAwareTransactionManager.java`, `V7__rang_buoc_quan_he_cung_tenant.sql`, test catalog/pool/CH1 |
| App và log | `HocVienExcelService.java`, `CsvWriter.java`, `NhacNoScheduler.java`, `application.yml`, `tokenStore.js` |
| Tests | `ApiJwtConfigTest.java`, `TenantPoolAndSchemaTest.java`, `PortalDataTest.java`, `SchedulerTenantScopeTest.java`, `CsvWriterTest.java`, các test frontend dùng API và token |
| Công cụ | `backend/pom.xml`, `frontend/package.json` và lockfile, Dockerfile, cấu hình Nginx dev/prod, CI và README |
| Báo cáo | 8 tài liệu Phase 4 và thư mục bằng chứng |

## Điều kiện còn mở

- Realm đã tồn tại cần Audience mapper trước khi đưa backend mới vào môi trường thật. Phiên đã cấp token cũ có thể cần refresh hoặc đăng nhập lại.
- V7 giữ dữ liệu cũ theo NOT VALID. Cần snapshot đã cấp quyền để kiểm tra quan hệ lịch sử và đánh giá quyền xóa trực tiếp trên tenant trước khi đổi grant hoặc validate.
- PostgreSQL runtime vẫn là principal chung được tin cậy để đặt GUC. Thí nghiệm CH1 kiểm tra lỗi lọc nghiệp vụ trong phạm vi đã xác định.
- Kiểm toán phụ thuộc và quét image là hai phạm vi khác nhau. Advisory còn lại, vòng đời bản Keycloak và kiểm tra image cần xử lý theo rollout đã được phê duyệt.
- Chưa chạy CI từ xa, TLS qua Caddy hoặc Production Image. Smoke proxy trên Windows dùng cấu hình Nginx production đã thay hostname và cổng cho fixture loopback. Tác vụ nhắc phí dùng test không có SMTP/Zalo thật.
- Phase 5 có thể tiếp tục kiểm tra rollback/restore và staging, triển khai scan image định kỳ, diễn tập xoay bí mật và đối soát dữ liệu lịch sử sau khi chủ dự án cấp nguồn.

## Bằng chứng

- [Threat Model](THREAT_MODEL.md), [phát hiện bảo mật](SECURITY_AUDIT_REPORT.md) và [quy trình triển khai](SECURITY_HARDENING_REPORT.md).
- [RLS](RLS_POLICY_AUDIT.md), [ma trận quyền](ROLE_PERMISSION_MATRIX.md), [ma trận kiểm thử](TENANT_ISOLATION_TEST_MATRIX.md) và [thí nghiệm CH1](RLS_COMPARATIVE_EXPERIMENT.md).
- [Thư mục bằng chứng tổng hợp](../evidence/phase4-security/README.md).

Kết luận áp dụng cho các ca đã chạy trên stack cô lập. Cấu hình hạ tầng triển khai, các advisory còn mở và dữ liệu lịch sử giới hạn phạm vi nghiệm thu.
