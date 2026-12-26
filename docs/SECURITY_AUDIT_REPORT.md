# Kiểm toán bảo mật EduNest

Phạm vi gồm mã nguồn, catalog PostgreSQL cô lập và hồi quy API/trình duyệt. Đối chiếu các nhóm kiểm soát truy cập, danh tính, cấu hình, validation và nhật ký theo [OWASP Top 10 2025](https://owasp.org/projects/top-ten/), [OWASP API Security Top 10 2023](https://owasp.org/projects/api-security-project) và [OWASP ASVS 5.0.0](https://owasp.org/projects/asvs/).

| ID | Mức | Component, bằng chứng và nguyên nhân | Ảnh hưởng | Khắc phục và xác minh |
|---|---|---|---|---|
| SEC-01 | P1 | JwtDecoder trước Phase 4 dựa issuer/JWKS, chưa buộc audience, loại token và sự hiện diện của hạn dùng | Token từ cùng realm có thể nằm ngoài mục đích cấp cho API | ApiJwtConfig kiểm tra audience, loại và claim bắt buộc. Hai realm cấp audience cho access token web. ApiJwtConfigTest kiểm tra chữ ký RSA và các điều kiện từ chối |
| SEC-02 | P1 | V1–V6 dùng FK ID đơn. RLS kiểm tra hàng con nhưng quan hệ FK không gắn tenant cha | Đường ghi bị thiếu kiểm tra ở dịch vụ có thể tạo quan hệ sai tenant | V7 thêm 10 FK tổ hợp. Test PostgreSQL xác nhận 23503 và giữ dữ liệu của hai tenant. Đối soát hàng lịch sử trước VALIDATE |
| SEC-03 | P2 | Giao dịch thiếu tenant trước đây bỏ qua gắn GUC, dựa vào trạng thái kết nối mặc định | Kết nối có thiết lập nền không mong đợi có thể nhận phạm vi sai | Gắn cả hai GUC local ở mỗi transaction, giao dịch thiếu tenant dùng giá trị rỗng. TenantPoolAndSchemaTest dùng một PID qua commit, rollback và job |
| SEC-04 | P2 | Health cấu hình show-details always | Trạng thái các thành phần nội bộ có thể lộ khi gọi trực tiếp backend | Chuyển sang never. Nginx prod chặn /actuator/ |
| SEC-05 | P1 | Kết quả refresh đang chờ từng có thể ghi lại token sau logout | Phiên lưu trong tab có thể xuất hiện lại sau khi người dùng kết thúc phiên | Ràng buộc kết quả refresh với phiên đã khởi tạo nó. Thêm test hồi quy logout khi lời gọi refresh chưa hoàn tất |
| SEC-06 | P2 | CSV chỉ xét ký tự đầu. Workbook chưa có giới hạn phạm vi dòng riêng | Dữ liệu chữ mở bằng bảng tính có thể bị diễn giải sai. Workbook lớn tăng chi phí xử lý | Trung hòa tiền tố công thức và khoảng trắng. Giới hạn 10.000 dòng dữ liệu, lỗi đọc chung. CsvWriterTest và UploadGuardTest |
| SEC-07 | P2 | Procedure tạo policy có EXECUTE qua PUBLIC. Scheduler ghi toàn stack lỗi | Application role gọi được entry point DDL dù quyền owner còn giới hạn. Lỗi kỹ thuật có thể chứa dữ liệu ngoài nhu cầu | V7 thu hồi EXECUTE từ PUBLIC. Scheduler ghi loại lỗi và dọn context khi thất bại. Kiểm tra quyền bằng catalog và test job |
| SEC-08 | P1 | npm audit ban đầu báo 2 critical, 1 high, 3 moderate trên chuỗi Vite/Vitest | Rủi ro chủ yếu thuộc dev server và test runner, bundle production được Nginx phục vụ | Nâng các công cụ liên quan và đồng bộ Node 24. npm audit trả 0 trên lockfile mới |
| SEC-09 | P1 | OSV ghi nhận advisory trên các thư viện Java đã đóng gói. Keycloak 24.0.5 và image base chưa có quét container | Phạm vi ảnh hưởng runtime phụ thuộc đúng phiên bản và đường gọi | Nâng Spring Boot 3.5.16, giảm từ 8 còn 4 tọa độ Maven có advisory. Còn mở với Jackson, Commons Lang, Log4j API và Keycloak |
| SEC-10 | P1 tiềm ẩn | Runtime giữ DELETE trên tenant. FK cascade có thể xóa audit khi xóa tenant bằng DB. Không có endpoint xóa tenant | Rủi ro trong mô hình mất credentials runtime hoặc công cụ ghi trực tiếp | Ghi nhận giới hạn. Đề xuất chuyển xóa toàn tenant sang principal vận hành và rà soát quy trình retention trước khi đổi grant |
| SEC-11 | P2 | Job và tenant được chọn bằng GUC với role runtime dùng chung | DB tin quyền gọi SQL của process ứng dụng | Local theo transaction và request bị gác JWT. Đánh giá tách quyền job theo vận hành trước khi thay mô hình |
| SEC-12 | P2 | Access log mặc định của Nginx có thể lưu query callback OIDC | Mã xác thực tạm thời và state có thể tồn tại trong log proxy | Dev/prod bỏ callback khỏi access log. Smoke Nginx kiểm tra yêu cầu callback và xác nhận chuỗi thử không xuất hiện trong log |

## Thành phần bổ sung

Upload giới hạn 2 MB, kiểm tra đầu ZIP và dùng POI để đọc OOXML. Formula/error cell bị từ chối ở các cột nhập, dữ liệu XLSX xuất dùng ô văn bản. Ứng dụng không dùng cache nghiệp vụ dùng chung giữa tenant. API sử dụng header cache của Spring Security. Token ở sessionStorage trong tab, nên XSS phía trình duyệt vẫn là ranh giới cần kiểm soát bằng CSP, TLS và phiên bản dependencies.

Nginx prod có CSP, frame deny, nosniff, giới hạn 3 MB và hai ngưỡng rate limit. Caddy kết thúc TLS và chặn bề mặt quản trị Keycloak từ host công khai theo cấu hình. Compose production không publish cổng PostgreSQL. Cấu hình được đọc và kiểm tra cú pháp Compose, smoke trên Nginx Windows kiểm tra xác thực qua proxy, CSP, frame/permissions, route health và lọc log callback. Docker image và Caddy/TLS triển khai chưa được chạy. Kiểm tra mẫu khóa/token phổ biến không trả kết quả. Git chỉ theo dõi mẫu .env trong nhóm tệp kiểm tra. Giá trị mặc định trong cấu hình dev được xem là dữ liệu phát triển. Rà soát theo mẫu không thay thế scanner lịch sử hay kiểm tra vault.

Phạm vi không có phép đo tải, xác thực TLS trên domain triển khai, gửi SMTP/Zalo hoặc đánh giá hệ thống AWS.

## Đối chiếu dependency

OSV querybatch ngày 06/12/2026 đối chiếu 58 tọa độ Maven trích từ metadata trong JAR trước và sau thay đổi. Bốn tọa độ còn advisory ở bản sau gồm jackson-core, jackson-databind, commons-lang3 và log4j-api. Mẫu Keycloak gồm keycloak-core, keycloak-services và keycloak-quarkus-server 24.0.5, cả ba có advisory. Đây là chỉ báo từ inventory, mức ảnh hưởng theo cấu hình và image cần được xác minh riêng. [OSV](https://osv.dev/) · [Kết quả đối chiếu](../evidence/phase4-security/osv-runtime.json)
