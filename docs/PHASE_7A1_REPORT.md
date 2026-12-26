# Báo cáo Phase 7A.1

**PASS ở lớp container, BLOCKED cho triển khai Lightsail 2 GB.** Cgroup 1.600 MiB đạt peak 919,72 MiB. Soak 30 phút ở 10 VU thực hiện 35.984 request với 0 lỗi, 0 OOM, 0 restart và 0 MiB swap cho nhóm container. Đã đo tải 2/5/10/20 VU, xác minh nghiệp vụ ghi, nhập Excel đồng thời, backup và restore. Việc nghiệm thu cần phép thử 2 GiB toàn host, tải nhiều vai trò, workbook gần giới hạn và queue có dữ liệu. [Kết quả benchmark](LOW_MEMORY_BENCHMARK_REPORT.md)

## Bằng chứng và phạm vi thay đổi

- Giữ nguyên Compose 4 GB và bằng chứng Phase 6/7A. Baseline 7A gồm 2.892 MiB trần container, 359 request ở 8 VU, Student List p95 45,42 ms trên 100 tenant và 10.000 học viên tổng hợp. Baseline dùng tải và điều kiện RAM riêng. [Phase 6](PHASE_6_REPORT.md) · [Phase 7A](PHASE_7A_REPORT.md)
- Hồi quy 74 backend và 44 frontend đạt. Backend chạy với PostgreSQL 224 MiB và pool của profile mới. Một lượt frontend chạy đồng thời với hai lab gặp timeout 5 giây. Lượt một worker chạy lại đủ 44 bài và đạt. Bài `PortalDataTest.kiemTraLai21DuongDiCachLyTenant` chạy lại toàn bộ 21 tình huống qua MockMvc và PostgreSQL thực. Lab kiểm tra riêng hai phiên OIDC thật và phản hồi học viên theo tenant. [Backend](../evidence/phase7a1-low-memory/backend-tuned-regression.log) · [Frontend](../evidence/phase7a1-low-memory/frontend-regression.log) · [Ma trận cách ly](TENANT_ISOLATION_TEST_MATRIX.md)
- Cấu hình được thêm dưới dạng overlay. Business logic, FORCE RLS, FK cùng tenant, Flyway, audit, Keycloak, OIDC/PKCE, scheduler và SMS-first giữ nguyên. SMTP/SMS thật tắt trong lab. Không tạo AWS Instance, thay đổi AWS Plan hay dùng dịch vụ trả phí. [Hướng dẫn profile](LOW_MEMORY_DEPLOYMENT_GUIDE.md)

## Điều kiện trước khi tạo máy thật

1. Đạt các gate 7A.1 trên VM 2 GiB, dùng image release đã quét và đúng kiến trúc máy. Có ngưỡng tải, rollback/exit và restore đã kiểm tra, số restart ngoài dự kiến và OOM đều bằng 0.
2. Hoàn thành 7B về đúng SKU, quyền tạo ở Singapore, credits, thuế và giới hạn tài khoản. Chốt ngày kết thúc demo trước khi credit hoặc Free Plan hết hạn.
3. Hoàn thành release checklist 7D. Xác nhận kết quả test OIDC/RLS, mức dùng CPU/RAM, kế hoạch xác nhận DNS/TLS và tường lửa cả hai họ IP.
4. Chủ dự án duyệt 7E cụ thể. Build trên laptop, xác minh digest và chuyển artifacts qua SSH. Mở riêng từng gate 7F–7J trước khi công khai hoặc bật dịch vụ thật.

[Kế hoạch Free-First](PHASE_7_FREE_FIRST_PLAN.md) · [Dự toán](MONTHLY_COST_ESTIMATION.md) · [Release checklist](PRODUCTION_RELEASE_CHECKLIST.md)
