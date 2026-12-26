# Mô hình đe dọa EduNest

## Tài sản và ranh giới tin cậy

```mermaid
flowchart LR
    B[Trình duyệt React] -->|Mã xác thực và PKCE S256| K[Realm Keycloak]
    K -->|Mã quay về callback| B
    B -->|Bearer qua reverse proxy| S[Spring Security]
    K -->|JWKS và issuer| S
    S -->|JWT đã kiểm tra| F[TenantContextFilter]
    F -->|UUID trong ThreadLocal| T[JpaTransactionManager]
    T -->|Biến cục bộ trên kết nối Hikari| P[PostgreSQL]
    P -->|RLS và khóa ngoại| R[Dữ liệu nghiệp vụ]
    J[Scheduler] -->|Một giao dịch theo từng tenant| T
    J -->|Kênh đã cấu hình| M[SMTP hoặc Zalo]
```

Bảo vệ dữ liệu học viên, liên hệ phụ huynh, điểm danh, công nợ, lịch sử audit, thông tin định danh và bí mật vận hành. Nguồn vào chính gồm đăng ký công khai, callback OIDC, API theo vai trò, workbook nhập, xuất dữ liệu, scheduler, quản trị Keycloak và kết nối PostgreSQL. Vai trò ứng dụng và migration là hai ranh giới riêng.

| STRIDE | Thành phần và rủi ro | Kiểm soát cần xác minh |
|---|---|---|
| Spoofing | Token có cùng issuer nhưng dành cho dịch vụ khác tại SecurityConfig | Chữ ký, issuer, audience, hạn và loại access token, claim tenant hợp lệ |
| Tampering | Ghi danh, lớp, buổi học và hóa đơn lưu khóa ngoại tại schema dùng chung | Phạm vi đối tượng trong service, RLS USING và WITH CHECK, khóa ngoại theo tenant |
| Repudiation | Thay đổi học phí hoặc xuất audit qua API | Nhật ký cùng giao dịch, quyền thêm/đọc của runtime, ghi nhận danh tính đã xác thực |
| Information disclosure | Dữ liệu tài chính qua export, health và giao diện giáo viên hoặc phụ huynh | Gác quyền endpoint, gác lớp hoặc học viên liên kết, không công khai chi tiết health, no-store |
| Denial of service | Đăng ký, file Excel, bộ lọc và xuất báo cáo | Giới hạn ingress, kích thước, thời gian dịch vụ và phân trang |
| Elevation of privilege | Quyền sửa thuộc tính tenant trong realm, scheduler và DB owner | Profile tenant chỉ admin sửa, tách credentials, quyền hệ thống giới hạn theo luồng, kiểm soát biến giao dịch |
