# Quyền PostgreSQL và xác thực constraint 7D

**PASS trên hai đường fresh và upgrade lab.** PostgreSQL 18.6 chạy Flyway core/module 11.20.3 và JDBC 42.7.15. Flyway hoàn tất đến V12. Cảnh báo tương thích PG18 ở bộ cũ không xuất hiện trong log nâng cấp lab. [Khả năng tương thích PostgreSQL của Redgate](https://documentation.red-gate.com/flyway/reference/database-driver-reference/postgresql-database) · [Fresh regression](../evidence/phase7d-pre-cloud/remediation/backend-fresh-regression.log) · [Upgrade VM](../evidence/phase7d-pre-cloud/remediation/guest-backend-upgrade.log)

| Role | Kết quả |
| --- | --- |
| `edunest_owner` | Chủ DB/schema và role Flyway. Không superuser, không BYPASSRLS. Secret riêng. |
| `edunest_app` | Runtime. Không superuser, không BYPASSRLS. Không có quyền Flyway history. Thử UPDATE dưới role này trả permission denied. |
| `edunest` | Admin PostgreSQL, dùng để backup/khôi phục cluster role trong lab. Quyền backup production cần phân công riêng khi nghiệm thu. |
| `keycloak` | Chủ database Keycloak với credential riêng. |

V10 thu hồi quyền trực tiếp của runtime và PUBLIC trên `flyway_schema_history`. V11 dùng `VALIDATE CONSTRAINT` trên 10 FK cùng tenant với lock timeout 5 giây theo transaction. Precheck dưới quyền kiểm toán chỉ đọc không thấy orphan ở cả 10 quan hệ. Mỗi FK dùng unique index `(tenant_id, id)` ở bảng đích. Tên, bảng nguồn, bảng đích, index và số hàng được lưu trong [inventory](../evidence/phase7d-pre-cloud/remediation/fk-precheck.txt). Upgrade 3 migration mất 201 ms theo Flyway, gồm V12 tạo index Student List. Đây là thời gian thực thi batch migration, chưa có phép đo riêng thời gian chờ khóa production. Không sửa/xóa dữ liệu hoặc tắt RLS. Sau upgrade có 10/10 FK validated, 16 bảng FORCE RLS, 10.801 học viên tổng hợp. Dữ liệu thật **NOT VERIFIED**. [Quyền runtime](../evidence/phase7d-pre-cloud/remediation/student-list-after-and-grants.txt)

Snapshot trước upgrade được xác minh tại volume `edunest-phase7d-remediation-backup`. Giữ bản đã kiểm và ba migration cũ nguyên trạng. Với rollback, khôi phục image app phù hợp và xác minh Flyway với schema đã nâng. Nếu cần khôi phục schema, dùng snapshot đã diễn tập trên database tách mạng trước khi có quyết định vận hành. [Backup trước nâng cấp](../evidence/phase7d-pre-cloud/remediation/pre-remediation-backup.log) · [Backup và restore sau nâng cấp](../evidence/phase7d-pre-cloud/remediation/backup-after-and-restore.log)
