# Kiểm thử khôi phục EduNest

## Kết quả

- Tạo cặp dump PostgreSQL business và Keycloak từ nguồn tổng hợp đã dừng các tiến trình app. Checksum hợp lệ, script đọc lại được hai archive. Khi gọi backup với tên database Keycloak thử nghiệm không tồn tại, job trả lỗi và bộ đã xác minh vẫn kiểm được cả bốn checksum. Kích thước hai dump là 2.818.207 và 217.102 byte. [Log backup](../evidence/phase6-performance/backup-verification.log)
- Khôi phục role và hai database vào một cụm PostgreSQL 18.6 mới chỉ nghe loopback cổng 55433. Đối chiếu fingerprint toàn bộ bảng gồm 17 bảng business, lịch sử migration, dữ liệu Keycloak, owner, grants, extensions, constraints và FORCE RLS. Các DB ứng dụng và Keycloak đều giữ dữ liệu so với bản chụp. [Kết quả restore](../evidence/phase6-performance/restore-service.json)
- Đối chiếu từng tenant và tổng 10.000 hóa đơn, 2.500 hóa đơn đã thanh toán, 375.000.000 ₫ đã thu và 1.125.000.000 ₫ chưa thu theo trạng thái hiện hành. Kết quả giữ 10.000 điểm danh, 100 bản ghi audit, 200 event thông báo và 100 attempt. Lịch sử ZNS và bảng cài đặt trong bộ chụp này có 0 dòng; kiểm thử ứng dụng tạo cài đặt ở bước smoke.
- Role runtime nhận lần lượt 0, 100, 0 và 0 học viên khi chưa có context, đọc tenant A, lọc tenant B từ A và kiểm tra sau commit. Chrome đăng nhập Keycloak qua PKCE, chạy 21/21 kiểm tra cách ly và 32 kiểm tra responsive. Thử được thao tác Excel, ghi danh, điểm danh, học phí, audit và Notification Center trên cụm phục hồi. Scheduler, SMS và email tắt trong drill. [Hồi quy trình duyệt](../evidence/phase6-performance/restore-smoke.log)
- PostgreSQL nguồn tổng hợp được restart 17,10 giây. Số lượng học viên, hóa đơn, job, attempt và tổng tiền khớp trước/sau. Phép này kiểm tra DB, chưa bao gồm request đang thực thi hoặc JVM đang kết nối đến DB đó. [Restart PostgreSQL](../evidence/phase6-performance/postgres-restart.json)
- Smoke Docker dùng đúng hai image production. Keycloak được dừng có kiểm soát, Caddy trả 502 và discovery phục hồi sau 35,13 giây. Lần đăng nhập tiếp theo qua Caddy/Nginx thành công sau khi restart backend. PostgreSQL giữ hai tenant tổng hợp đã commit. Keycloak vẫn áp dụng xác minh email và chỉ tài khoản tổng hợp được xác nhận qua Admin API nội bộ. [Smoke Docker](../evidence/phase6-performance/docker-smoke-production-images.log)

## Mốc thời gian

| Bước | Thời gian |
|---|---:|
| Tạo và xác minh bộ backup | Khoảng 5 giây theo metadata UTC |
| Restore role và hai database | 6,27 giây |
| Tạo cụm đích, restore và đối chiếu dữ liệu | 49,20 giây |
| Từ tạo cụm đích đến hoàn thành đăng nhập, tải và browser smoke | 184,94 giây |

Drill dùng bộ snapshot đã có sẵn trên cùng máy. Thời gian lab nằm dưới RTO đề xuất 60 phút. Chuyển archive từ kho ngoài host, TLS thật, cấp secret, công bố DNS và chuyển lưu lượng chưa nằm trong thời gian này. RPO 24 giờ vẫn là mục tiêu vận hành đề xuất chờ xác minh lịch, lưu trữ ngoài host và tuổi bản tốt khi phát sinh sự cố.

[Quy trình](BACKUP_RECOVERY_GUIDE.md) · [Script drill](../infra/performance/restore-drill.py) · [Benchmark HTTP sau restore](../evidence/phase6-performance/http-restored-mixed.json)
