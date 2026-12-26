# Phase 8 — Onboarding hai chủ trung tâm

**Chuẩn bị UAT cho đúng hai người dùng, chỉ với dữ liệu giả lập.** Chủ dự án điền ngày bắt đầu, kết thúc, người hỗ trợ và người chịu trách nhiệm thu hồi. Chỉ bật quyền sau khi security gate, AWS smoke và kiểm tra Access/OIDC thực tế đã đạt. [Nghiệm thu bảo mật](PHASE_8_FINAL_SECURITY_ACCEPTANCE.md) · [Runbook truy cập](PHASE_8_EXTERNAL_ACCESS_RUNBOOK.md)

| Hồ sơ | Tenant | Role | Bộ dữ liệu mẫu |
| --- | --- | --- | --- |
| Chủ A | CMP436 Pilot A | CENTER_ADMIN ở tenant A | `HV-A01`, `HV-A02`, `Lop A-01`, một hóa đơn mẫu đã thanh toán, một buổi điểm danh |
| Chủ B | CMP436 Pilot B | CENTER_ADMIN ở tenant B | `HV-B01`, `HV-B02`, `Lop B-01`, một hóa đơn mẫu đã thanh toán, một buổi điểm danh |

Không dùng email học viên, số điện thoại, giấy tờ hoặc tên người thật trong hồ sơ mẫu. Dùng biệt danh và địa chỉ fixture `example.invalid` nếu trường dữ liệu yêu cầu. Email định danh của hai chủ trung tâm là dữ liệu truy cập được xác minh qua kênh riêng và chỉ dùng trong Access/Keycloak theo quyết định chủ dự án. Giữ thông báo thật tắt.

## Tạo tài khoản sau phê duyệt

1. Chủ dự án ghi hai email Access chính xác trong hồ sơ vận hành riêng và xác minh danh tính qua kênh đã thống nhất. Chặn đăng ký tenant qua edge của pilot ngoài cửa sổ cấp tài khoản. Giữ route cấp tài khoản trên đường vận hành giới hạn riêng khi cần.
2. Dùng luồng đăng ký trung tâm sẵn có cho từng tenant, qua đường vận hành đã duyệt. Luồng `POST /api/public/tenants` tạo UUID riêng, user Keycloak có `tenant_id` và `CENTER_ADMIN`, rồi ghi tenant và tài khoản trong PostgreSQL. Nhập trực tiếp thông tin tài khoản qua giao diện hoặc môi trường vận hành bảo mật. Không lưu payload có mật khẩu. Kiểm hai tenant UUID khác nhau, mỗi tài khoản đúng một vai trò và đúng `tenant_id`. Nếu bước cấp thất bại, đối soát Keycloak và ứng dụng trước khi thử lại.
3. Với SMTP đang tắt, người vận hành xử lý xác minh email trực tiếp qua kênh đã thỏa thuận rồi xác nhận trạng thái ở Keycloak. Nếu chủ dự án cấp mật khẩu khởi tạo, đặt lại dạng tạm thời và yêu cầu đổi trong Keycloak trước UAT. Người dùng nhận thông tin khởi tạo qua kênh riêng được duyệt. Kiểm login, token role/tenant và trạng thái người dùng mà không lưu token làm bằng chứng.
4. Trồng dữ liệu thông qua UI/Import Excel với tài khoản của từng tenant. Tạo file riêng cho A và B, ghi rõ mã lớp và học viên đúng bảng mẫu. Mỗi người nhận đường dẫn app và hướng dẫn riêng. Giữ SMS/email thật tắt và chặn lại chức năng tạo tenant qua edge nếu đã mở tạm cho bước cấp tài khoản.

## Hướng dẫn gửi cho người dùng sau phê duyệt

1. Mở `https://app.<DOMAIN>` trên Chrome máy tính hoặc điện thoại. Đăng nhập Access bằng danh tính được mời, rồi đăng nhập EduNest để vào trung tâm được giao. Thực hiện đổi mật khẩu nếu được yêu cầu.
2. Vào **Học viên**, thêm một học viên giả, mở chi tiết, sửa, tải lại trang và kiểm thay đổi. Thử lưu trữ/khôi phục. Vào **Lớp học** để ghi danh học viên mẫu và **Học phí** để xem hóa đơn mẫu. Không nhập dữ liệu cá nhân thật.
3. Vào **Học viên → Import Excel**, dùng mẫu riêng được cấp. Kiểm preview, kết quả và biên nhận. Thử trên laptop và điện thoại, sau đó đăng xuất. Báo lỗi kèm thiết bị và thời điểm, không gửi mật khẩu, mã đăng nhập hay ảnh có thông tin nhạy cảm.

## Checklist UAT và bằng chứng

| Ca kiểm | Kết quả mong đợi | Thực tế / bằng chứng |
| --- | --- | --- |
| Access laptop/mobile, auth trực tiếp, refresh và logout | Đúng danh tính vào được; hết phiên hoặc đăng xuất dẫn về luồng xác thực; danh tính ngoài danh sách bị từ chối cả hai host | Chờ UAT |
| Dashboard, Học viên, Lớp học, Học phí | Giao diện tiếng Việt, tải đúng và chỉ có bộ dữ liệu tenant mình | Chờ UAT |
| CRUD và reload | Tạo/sửa/lưu trữ/khôi phục còn sau reload. Chỉ thử xóa học viên giả không có lịch sử | Chờ UAT |
| Import Excel và ghi danh | Preview, import, biên nhận chính xác; học viên gắn đúng lớp và tenant | Chờ UAT |
| Học phí và điểm danh lịch sử | Giữ hóa đơn đã thanh toán và lịch sử điểm danh; xóa học viên có lịch sử bị chặn | Chờ UAT |
| Cách ly dữ liệu do người vận hành kiểm | Tenant A/B chỉ xem dữ liệu của mình; truy cập ID fixture tenant kia qua API thông thường bị từ chối | Chờ UAT |
| Thu hồi | Access session và Keycloak session bị thu hồi; không vào lại sau khi quyền bị gỡ | Chờ UAT |

## Phiếu phản hồi

- Mã người tham gia A/B, ngày giờ, thiết bị và phiên bản Chrome
- Tác vụ đã thử và kết quả mong đợi/thực tế
- Mức cản trở công việc từ 1 đến 5, trong đó 5 là không thể tiếp tục
- Các bước tái hiện, mã fixture liên quan, ảnh đã che dữ liệu nhạy cảm nếu có
- Một điều rõ ràng và một điều cần cải thiện

Khi hết pilot hoặc gặp lỗi mất cách ly, chủ dự án thu quyền Access của tài khoản liên quan trên cả hai ứng dụng, thu hồi phiên, vô hiệu hóa user Keycloak và thu hồi phiên/refresh token. Kiểm JWT đã phát còn hiệu lực tới hạn nào, giữ edge denial trong khoảng đó và xác minh lại qua clean session. Nếu có nghi ngờ rò rỉ hoặc không thể kiểm soát phiên, dừng route pilot và bảo toàn log đã lọc cùng backup. Dữ liệu giả lập được giữ theo lịch đã duyệt; việc xóa cần quyết định riêng.
