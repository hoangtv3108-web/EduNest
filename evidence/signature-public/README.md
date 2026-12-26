# Bằng chứng phát hành EduNest Signature V17

Bản Signature V17 đang chạy tại [edunest-app.duckdns.org](https://edunest-app.duckdns.org). Ngày 25/12/2026 UTC, đợt cập nhật dùng đúng hai image AMD64 trong [manifest](candidate-manifest.json). Phiên bản PostgreSQL là 18.7. V17 là mốc migration Flyway của ứng dụng.

| Phép kiểm | Kết quả |
| --- | --- |
| Hồi quy local trước đóng gói | 109/109 Backend, 47/47 Frontend và 5/5 ca tài chính ở lượt kiểm bổ sung |
| Khôi phục trước cập nhật AWS | Khớp 119 dấu vân tay bảng của PostgreSQL V13 và Keycloak |
| Bảo toàn dữ liệu qua migration | Khớp các cột lịch sử ở 17 bảng và 100 hóa đơn |
| Phân quyền và cách ly | PKCE, đăng xuất, RBAC và truy vấn RLS đạt trong canary |
| Độ trễ trên EC2 | p95 79,85 ms cho API danh sách học viên trên 60 request HTTPS loopback, 0 lỗi |
| EC2 2 GiB sau mở public | 5/5 container chạy, 550 MiB RAM khả dụng, 0 OOM và 0 restart tại lúc hậu kiểm |
| Image Frontend | 0 lượt khớp Critical và 0 High trong Grype |
| Image Backend | 5 lượt khớp Critical và 2 High, tương ứng 6 advisory Spring được đánh giá `NOT_AFFECTED` theo digest |

Kết quả kiểm thử xác định phạm vi ứng viên và dữ liệu tại thời điểm đo. OpenVEX không thay đổi kết quả scanner hoặc phiên bản dependency. Chủ dự án duyệt sáu kết luận cho digest Backend trong [OpenVEX](backend.openvex.json). [Đối chiếu các finding](critical-high-advisories.csv)

Phép đo loopback không bao gồm độ trễ Internet tải trang. Safari trên thiết bị thật, thực nghiệm CH2 và thời lượng điểm danh bằng người dùng thật chưa được nghiệm thu. SMS thật và nhắc học phí tự động đang tắt.
