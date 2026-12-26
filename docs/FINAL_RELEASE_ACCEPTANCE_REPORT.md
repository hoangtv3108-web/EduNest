# Nghiệm thu Phase 7D

**Phase 7D BLOCKED. AWS Phase 7E BLOCKED.** Không tự duyệt rollout. Chi phí dịch vụ phát sinh **0 VNĐ**.

| Gate | Previous Result | Current Result | Evidence | Remaining Blocker |
| --- | --- | --- | --- | --- |
| Critical/High | 32 Critical, 386 High package matches | FAIL và BLOCKED: 6 Critical, 103 High trên năm image ứng viên | [Remediation report](VULNERABILITY_REMEDIATION_REPORT.md) | Cần đóng hoặc đánh giá/phê duyệt các kết quả còn mở theo từng digest |
| Runtime và Flyway history | FAIL | PASS lab | [Database report](DATABASE_PRIVILEGE_AND_CONSTRAINT_REPORT.md) | Production DB roles và credential chưa nghiệm thu |
| Foreign keys lịch sử | 0/10 validated | PASS lab 10/10 | [Catalog upgrade](../evidence/phase7d-pre-cloud/remediation/guest-backend-upgrade.log) | Dữ liệu thật NOT VERIFIED |
| Flyway với PG18.6 | Warning | PASS fresh và upgrade lab | [Backend regression](../evidence/phase7d-pre-cloud/remediation/backend-fresh-regression.log) | Lặp lại trên bộ image và dữ liệu được duyệt |
| Student List query | Join trước LIMIT | Cải thiện SQL, p95 HTTP NOT VERIFIED | [Performance report](PERFORMANCE_ROOT_CAUSE_REPORT.md) | Test A/B theo gate chính thức còn mở |
| Read/mixed | Read PASS; mixed FAIL 655,77 ms, worst 1.528,35 ms | NOT VERIFIED trên release cuối | [Benchmark gate](CONTROLLED_MIXED_WORKLOAD_REPORT.md) | Một read và hai mixed controlled, kèm C/D |
| Notification worker | 16 test trước PASS | NOT VERIFIED đồng thời trong mixed | [Benchmark gate](CONTROLLED_MIXED_WORKLOAD_REPORT.md) | Test transport nhận thực tế trong workload, retry, quota và idempotency |
| Profile Update | NOT VERIFIED | Feature gap | [Student controller](../backend/src/main/java/com/edunest/backend/controller/HocVienController.java) | Xác nhận phạm vi duyệt trước khi thêm endpoint |
| Backup/restore | PASS 17 giây | PASS lab, 33 giây sau upgrade, khôi phục cả PostgreSQL app và Keycloak | [Backup/restore](../evidence/phase7d-pre-cloud/remediation/backup-after-and-restore.log) | Kiểm lại sau thay PostgreSQL/Keycloak |
| Release và regression | Artefact lab, 84 backend và 45 frontend PASS | Ứng viên AMD64, backend đã chạy lại | [Resume](RESUME_STATE.md) | Bộ image cuối chưa chốt, auth domain chính thức chưa duyệt |
| Production config và AWS | BLOCKED | BLOCKED, kiểm cú pháp Compose và shell PASS bằng fixture | [Kiểm cú pháp](../evidence/phase7d-pre-cloud/remediation/production-config-static.txt) · [Handover](HANDOVER_WITHOUT_CODEX.md) · [AWS approval](AWS_PRE_DEPLOYMENT_APPROVAL.md) | Domain/issuer, TLS, tương thích Keycloak, account/credit và phê duyệt |
