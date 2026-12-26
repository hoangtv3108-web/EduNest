# Phase 8A — Sao lưu AWS và diễn tập khôi phục EduNest

**Ngày báo cáo 15/12/2026. AWS Backup PASS. Restore local PASS. Migration V13 từ bản sao AWS PASS. CRUD end-to-end PASS trên lab.** Bản AWS CMP436 vẫn chạy phiên bản đã nghiệm thu.

## Backup AWS và bảo vệ dữ liệu

Ngày 14/12 lúc 22:08 giờ Việt Nam, đã sao lưu `edunest` và `keycloak` bằng `pg_dump` custom, xuất vai trò với `pg_dumpall --roles-only --no-role-passwords` và lưu Flyway history, năm Docker image ID, phiên bản cấu hình runtime, thời điểm và SHA-256. Tệp env nằm bên trong gói mã hóa. Không có mật khẩu, token hoặc khóa riêng trong log hay manifest công khai. Hai DB có tổng dung lượng 24.006.014 byte. EC2 còn 23 GiB ở bước kiểm tra trước backup. [Bằng chứng chụp và kiểm tra checksum](../evidence/phase8/aws-backup.txt)

Hai dump dùng snapshot nhất quán cấp database. Dấu vân tay các bảng `public` trước và sau hai dump trùng nhau. Phép đối chiếu lại sau restore khớp 119 bảng của hai database. Cách này phù hợp với lượt pilot yên ổn đã quan sát, không cung cấp giao dịch nguyên tử xuyên DB khi có ghi đồng thời. Không dừng ứng dụng, khóa ghi chủ động hoặc thay cấu hình EC2. Với lượt bận, chuyển sang cửa sổ không có ghi hoặc quy trình snapshot có phối hợp đã diễn tập.

Tệp `edunest-aws-20261214T150854Z-RDSDWzne.tar.cms`, 359.327 byte, đã mã hóa CMS AES-256-GCM trên EC2 bằng chứng chỉ public khôi phục và nhận ở `backups/phase8-aws/`. SHA-256 cả hai đầu là `5dca61d426bd3ce3be26a8921af63a371294457294b4fbd397e3c7760e20d36e`. Khóa RSA riêng được mã hóa, passphrase bảo vệ bằng Windows DPAPI trong `%LOCALAPPDATA%\EduNest\AwsRecovery` của chủ máy. Bản dump giải mã để restore đi qua bộ nhớ và stdin vào PostgreSQL clone. Gói và khóa riêng nằm ngoài Git. Trước khi dùng cho khách thật, chủ dự án cần xác minh một bản sao mã hóa và đường khôi phục khóa trên thiết bị độc lập. CA riêng của Caddy không nằm trong gói backup DB.

## Restore và nâng cấp

| Bước | Kết quả |
| --- | --- |
| Kiểm tra gói | PASS. SHA-256 gói khớp, xác thực CMS thành công và 8 checksum thành phần khớp |
| Restore V12 cô lập | PASS trong 13,6 giây cho riêng thao tác restore/verify sau khi có tệp. PostgreSQL 18.7, V12, 119 bảng khớp, 16 bảng FORCE RLS, 0 FK chưa validate, hai role app/owner không có superuser hay BYPASSRLS. Runtime thiếu tenant chỉ đọc được 0 hàng. Tồn tại tài khoản demo đã xác minh, 1 tenant, 1 lớp CMP436, 0 học viên và 0 hóa đơn trong snapshot. Bản V12 giữ nguyên trong container đã dừng, network none |
| Clone Phase 7.5 | PASS. Tạo bản sao thứ hai từ cùng gói, đối chiếu V12 trước, dùng mật khẩu DB riêng cho lab và chạy JAR Phase 7.5. Flyway tự áp dụng V13. Tenant/lớp gốc, mốc đếm học viên/hóa đơn, FORCE RLS và bốn FK không cascade được xác minh. Các dịch vụ test nghe trên loopback, mạng Docker của clone tắt IP masquerade |

[Log restore V12](../evidence/phase8/restore-v12.txt) · [Bản sao đối chiếu](../evidence/phase8/restore-upgrade-copy.txt) · [Log migration V13](../evidence/phase8/migration-v13.txt)

## Kiểm thử tích hợp

Spring, PostgreSQL và Keycloak chạy thật trên bản sao local. Ba phiên PKCE gồm quản trị demo, phụ huynh tổng hợp và quản trị tenant B tổng hợp. Kiểm thử HTTP đạt tạo, đọc, cập nhật, lưu trữ, khôi phục, xóa hồ sơ trống, chặn xóa hồ sơ có lịch sử, preview/import/biên nhận XLSX, 401 khi chưa xác thực, 403 do RBAC và 404 khi quản trị tenant B truy cập UUID tenant A. Hóa đơn đã thanh toán và điểm danh vẫn tồn tại sau lần xóa bị chặn. Snapshot AWS gốc có 0 hóa đơn nên hai bản ghi lịch sử dùng kiểm thử được tạo bằng dữ liệu tổng hợp chỉ trên bản sao. [Log API thật](../evidence/phase8/live-crud-api.txt)

Frontend Vite chạy trang EduNest thật trên backend này. Desktop 900 px tạo hồ sơ và thấy lại sau refresh. Mobile 390 px mở chi tiết, sửa, lưu trữ, lọc trạng thái, khôi phục và đọc lại sau refresh. Phiên browser dùng token từ lần đăng nhập PKCE vào Keycloak local. Các request CRUD không dùng mock. [Log browser](../evidence/phase8/live-crud-browser.txt) · [Desktop](../evidence/phase8/desktop-live-crud.jpg) · [Mobile](../evidence/phase8/mobile-live-crud.jpg)

## Lịch đề xuất cho hai chủ pilot

- Lập lịch backup ngoài giờ cao điểm mỗi ngày và trước mọi migration. Mục tiêu **RPO ≤ 24 giờ**, **RTO ≤ 60 phút** bao gồm giải mã, restore hai DB và xác minh đăng nhập. Thời gian 13,6 giây chỉ là diễn tập restore DB trên máy hiện tại.
- Giữ 14 bản theo ngày và 4 bản theo tuần sau khi chủ dự án chốt dung lượng và retention. Giữ một bản ngoài EC2 có thể giải mã bởi người khôi phục đã được cấp quyền. Báo lỗi nếu checksum, chuyển bản mã hóa hoặc lần chạy gần nhất thất bại. Diễn tập sau khi đổi PostgreSQL, Keycloak, Flyway hoặc luân chuyển khóa.
- Lượt này sao lưu thủ công. Chưa cài lịch tự động, đích cloud mới hoặc retention xóa bản cũ.
