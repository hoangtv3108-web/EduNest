# Kiểm toán chính sách RLS

```mermaid
flowchart LR
    S[JWT đã xác thực] --> F[UUID tenant hoặc từ chối]
    F --> L[ThreadLocal trong request]
    L --> T[Bắt đầu giao dịch JPA]
    T --> C[set_config local trên kết nối dùng để truy vấn]
    C --> R[USING giới hạn hàng có thể thấy]
    C --> W[WITH CHECK xác minh tenant của hàng mới]
    T --> E[COMMIT hoặc ROLLBACK xóa thiết lập local]
```

| Bảng | Cột phạm vi | RLS và FORCE | Lưu ý |
|---|---|---|---|
| tenant | id | Có | Policy tenant mặc định và SELECT cho tác vụ liệt kê |
| tai_khoan | tenant_id | Có | Liên kết với sub Keycloak |
| phu_huynh | tenant_id | Có | V7 kiểm tra cùng tenant với tài khoản |
| hoc_vien | tenant_id | Có | V7 kiểm tra cùng tenant với phụ huynh |
| lop | tenant_id | Có | V7 kiểm tra cùng tenant với giáo viên |
| buoi_hoc | tenant_id | Có | V7 kiểm tra cùng tenant với lớp |
| ghi_danh | tenant_id | Có | V7 kiểm tra cùng tenant với học viên và lớp |
| diem_danh | tenant_id | Có | V7 kiểm tra cùng tenant với buổi và học viên |
| hoa_don_hoc_phi | tenant_id | Có | V7 kiểm tra cùng tenant với ghi danh |
| lich_su_nhac_no | tenant_id | Có | V7 kiểm tra cùng tenant với hóa đơn |
| nhat_ky_kiem_toan | tenant_id | Có | Runtime SELECT/INSERT, không cấp UPDATE/DELETE trực tiếp |
| bien_nhan_nhap_excel | tenant_id | Có | Biên nhận theo tenant và hash, runtime thêm/đọc |
| flyway_schema_history | Không có | Không áp dụng | Metadata migration, không chứa dữ liệu nghiệp vụ |
| Hồ sơ thanh toán riêng | Chưa có bảng | Không áp dụng | Xác nhận toàn phần nằm ở hóa đơn hiện có |

Policy tenant chung dùng USING và WITH CHECK cùng biểu thức. SELECT, UPDATE và DELETE chỉ thấy hàng trong phạm vi. INSERT và giá trị mới của UPDATE phải qua WITH CHECK. UUID mặc định rỗng trả NULL. PostgreSQL cấp policy SELECT riêng cho TenantLister qua GUC cục bộ, chỉ trên bảng tenant. Không có SECURITY DEFINER trong migration nghiệp vụ.

| Role | Mục đích | Quyền và giới hạn |
|---|---|---|
| postgres hoặc quản trị nền tảng | Tạo cụm và khôi phục | Quyền cao gồm bypass RLS, tách khỏi runtime |
| edunest_owner | Flyway và chủ schema nghiệp vụ | DDL và quản trị policy. FORCE áp với truy vấn dữ liệu thông thường |
| edunest_app | Spring Boot runtime | DML theo grant và RLS, không SUPERUSER/BYPASSRLS/CREATEROLE/CREATEDB. V7 bỏ quyền thực thi thủ tục tạo policy qua PUBLIC |
| keycloak | DB danh tính riêng | Không phải tài khoản truy vấn nghiệp vụ |
| Role chỉ đọc và backup | Cấu hình tùy môi trường | Chưa xác minh catalog Production |

V7 thêm 10 khóa ngoại tổ hợp, giữ hành vi xóa hiện hành. NOT VALID kiểm tra các quan hệ tạo mới hoặc sửa khóa, giữ nguyên dữ liệu cũ để đối soát. Khóa ngoại ID cũ vẫn tồn tại. Cần kiểm tra khóa cũ và đường cascade với snapshot đã cấp quyền trước khi VALIDATE và cân nhắc bỏ ràng buộc dư.

RLS dựa vào GUC do ứng dụng thiết lập, nên PostgreSQL tin principal ứng dụng đặt ngữ cảnh giao dịch. Thiết kế này giới hạn lỗi thiếu điều kiện tenant trong câu truy vấn nghiệp vụ. Nó không cung cấp ngăn cách với chủ schema, superuser hoặc ứng dụng đã mất quyền kiểm soát credentials. Quyền DELETE trực tiếp vào tenant cũng có thể kéo theo cascade trên audit dù lệnh DELETE audit trực tiếp bị từ chối.
