# Kế hoạch xử lý hai tenant tổng hợp phụ

**Khuyến nghị hiện tại — giữ nguyên dữ liệu và giới hạn benchmark theo UUID của hai tenant gốc. Xóa vĩnh viễn — BLOCKED.**

| Nhóm | Pilot 1 | Pilot 2 |
| --- | --- | --- |
| Gốc, giữ | `c1ef9184-ad79-48e2-ba7b-e2ee6cee174d` | `42684d6e-cecf-436a-a235-dc3f012b2076` |
| Phụ, thuộc phạm vi đề xuất | `97410cd5-7c06-4f9c-91e1-9a1c99b1bd17` | `a3b042b0-1da8-4925-8ab3-2609631c846e` |
| Tạo tenant phụ, 08/12/2026 UTC | 15:58:52.183416 | 15:59:22.636516 |

Hai bản ghi phụ trùng tên fixture, được tạo sau hai tenant gốc trong các lần gọi runner. Kiểm tra trên database chỉ tìm thấy tên học viên theo prefix fixture và tài khoản theo pattern `pilot-<UUID>@example.invalid`. Keycloak có ba identity tổng hợp cho mỗi UUID phụ. Pilot 2 phụ mới có hai bản ghi tài khoản ứng dụng, cho thấy quy trình tạo fixture dừng giữa chừng. Bằng chứng là đối chiếu trên VM lab, với số đếm và metadata. [PostgreSQL](../evidence/phase7d-pre-cloud/guest-postgres-audit.txt) · [Keycloak](../evidence/phase7d-pre-cloud/guest-tls-session-audit.txt)

| Bảng hoặc kho | Pilot 1 phụ | Pilot 2 phụ |
| --- | ---: | ---: |
| `tenant` | 1 | 1 |
| `hoc_vien` | 100 | 100 |
| `buoi_hoc`, `diem_danh`, `ghi_danh`, `hoa_don_hoc_phi`, `lop` (mỗi bảng) | 1 | 1 |
| `nhat_ky_kiem_toan` | 3 | 3 |
| `phu_huynh` | 1 | 0 |
| `sms_reminder_attempt`, `sms_reminder_event` (mỗi bảng) | 1 | 0 |
| `tai_khoan` | 3 | 2 |
| `bien_nhan_nhap_excel`, `lich_su_nhac_no`, `sms_reminder_contact`, `sms_reminder_settings` (mỗi bảng) | 0 | 0 |
| Keycloak identity | 3 | 3 |

Mỗi tenant phụ có audit điểm danh, phát sinh hóa đơn và xác nhận học phí. Các FK phụ thuộc có hành vi cascade và set-null khác nhau. Identity nằm trong database riêng và không bị xóa cùng hàng `tenant`. `email_fallback_daily_quota` là hạn mức toàn cục, không thuộc đợt dọn.

## Dry-run và phê duyệt

1. Chạy lại [SQL inventory chỉ đọc](../evidence/phase7d-pre-cloud/guest-audit.sql) và đối chiếu cả bốn UUID, counts, tiền tố fixture, audit và các hàng `user_attribute` Keycloak. Dừng nếu UUID, vai trò hoặc số bản ghi thay đổi bất ngờ.
2. Chuẩn bị bộ backup mới gồm cả hai database và role definitions, kiểm tra SHA-256, sau đó restore vào instance PostgreSQL tách mạng. Lưu ID snapshot, ngày giờ và người duyệt. Bảo vệ bản dump như dữ liệu nhạy cảm.
3. Ưu tiên giữ nguyên. Nếu cần archive, thực hiện trong bản sao kiểm toán đã mã hóa sau khi duyệt cách quản lý các identity phụ. Nếu chủ dự án chọn xóa, cần phê duyệt riêng hai UUID chính xác, phạm vi PostgreSQL và Keycloak, tác động audit, thứ tự thao tác, thời hạn giữ backup và người có quyền thực hiện. Các luồng liên quan hai database cần đối soát sau thao tác vì không chia sẻ giao dịch.
4. Kiểm tra lại hai UUID gốc, số học viên, biên nhận, kết quả RLS, audit còn lưu và số lượng identity. Chưa thực hiện hard delete hoặc disable identity trong đợt này.
