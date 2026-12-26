# EduNest Signature — Lệnh triển khai trực tiếp cho Codex

**Mục tiêu:** Nâng cấp chính dự án EduNest hiện tại, triển khai đồng thời nghiệp vụ lịch cố định, hủy buổi và học bù, đồng bộ giao diện toàn hệ thống theo mẫu EduNest Signature đã thiết kế trên Stitch. Không tạo một ứng dụng mẫu thứ hai.

**Repository đích:** thư mục EduNest.
**Nguồn tham chiếu thiết kế:** mẫu Stitch trong thư mục thiết kế đi kèm.
**Môi trường thực hiện:** LOCAL, dữ liệu giả lập. Không triển khai AWS, không thay đổi Security Group, IAM, SSM, DNS hay dữ liệu pilot. Không gửi email/SMS thật, không mua tài nguyên mới.

## 1. Cách bắt đầu (bắt buộc)

Bạn là Senior Full-stack Engineer, Product Designer và QA Engineer phụ trách EduNest. Hãy thực thi đến khi mã nguồn thật, migration, API, giao diện, kiểm thử và demo local hoạt động; không chỉ đưa kế hoạch hoặc mockup.

1. Đọc AGENTS.md, git status, diff hiện có, cấu trúc repo, tài liệu nghiệp vụ, checklist và các test hiện hữu. Giữ nguyên thay đổi của chủ dự án. Không reset, xóa dữ liệu, rewrite history hoặc cài skill bên thứ ba chưa được duyệt.
2. Xác định schema, migration cuối cùng (V14 đã xuất hiện trong lịch sử dự án, nhưng kiểm tra thực tế), quy tắc tính học phí, các entity lớp/buổi học/giáo viên/điểm danh, tenant context, RLS, DTO, API và cấu trúc route. Đọc cả quy trình tạo tài khoản quản trị, giáo viên, phụ huynh đang có.
3. Ghi nhận baseline: các test thực sự chạy, lỗi hiện có, screenshot local trước thay đổi. Làm việc trên nhánh riêng nếu repo có Git; không tự ý commit/push nếu không được giao. Dùng database test/local riêng.
4. Đọc thiết kế Stitch qua phiên được cấp quyền hoặc bộ ZIP/ảnh/DESIGN.md do chủ dự án cung cấp. Nếu chưa truy cập được thiết kế, yêu cầu đúng tài nguyên thiếu; không tự nhận đã đối chiếu. HTML xuất từ Stitch chỉ là tham chiếu, không chạy script lạ và không thay nguyên frontend bằng HTML mẫu. Tận dụng React/Vite/TypeScript, bộ công cụ và kiến trúc backend hiện có.
5. Lập bản đồ route/component → màn hình Stitch → API thật → trạng thái UX. Sau đó triển khai theo từng lát chức năng end-to-end, chạy regression và chỉnh lỗi đến khi đạt tiêu chí.

## 2. Nghiệp vụ mới — lịch học cố định

### 2.1 Tạo và xem trước
- Chủ trung tâm vào Lớp học → chọn lớp → Thiết lập lịch cố định, hoặc vào Lịch học → Tạo lịch định kỳ.
- Tự điền lớp, giáo viên phụ trách và thời lượng/giờ gợi ý từ buổi gần nhất nếu phù hợp. Cho phép chọn nhiều thứ trong tuần; mỗi thứ có giờ bắt đầu và kết thúc riêng. Nhập ngày bắt đầu/kết thúc, có giới hạn phạm vi hợp lý và hiển thị rõ giới hạn. Đề xuất giới hạn 6 tháng/lượt, điều chỉnh theo nghiệp vụ thực tế.
- Trước khi lưu, backend tính danh sách ngày giờ thực tế, số buổi hợp lệ, số xung đột và lý do. Dùng timezone Asia/Ho_Chi_Minh; ngày bắt đầu/kết thúc bao gồm các ngày được chọn.
- Kiểm tra lớp và giáo viên thuộc tenant; ngày giờ hợp lệ; bắt đầu trước kết thúc; lớp hoạt động; không chồng lịch cùng lớp hoặc cùng giáo viên. Nếu hệ thống có phòng học, dùng ràng buộc phòng hiện hành, không tự bịa module phòng học.
- Dùng khoảng nửa mở [bắt đầu, kết thúc), cho phép hai buổi nối tiếp đúng phút. Buổi hủy không chiếm khung giờ; buổi học bù đang hoạt động vẫn chiếm khung giờ.
- Preview ghi rõ buổi nào hợp lệ, buổi nào xung đột, không chỉ hiển thị tổng. Cho phép bấm sửa khung giờ; nếu có lựa chọn bỏ qua xung đột, phải cho thấy chính xác những buổi bị bỏ qua và xác nhận rõ. Không âm thầm bỏ sót buổi.
- Xác nhận tạo lịch một lần sinh các session thật trong DB, không phải mock. Backend tái kiểm tra toàn bộ trong giao dịch; preview cũ không được coi là bảo đảm trống lịch. Nếu dữ liệu đổi, trả thông tin xung đột và cho xem lại.

### 2.2 Tính nhất quán và sửa lịch
- Có định danh quy tắc định kỳ, phiên bản nếu cần, danh tính occurrence ổn định và liên kết buổi sinh từ lịch. Tận dụng schema thật; không tạo bảng trùng vai trò với bảng có sẵn.
- Sinh lịch idempotent: gửi lại yêu cầu, double-click, hai request cạnh tranh không tạo buổi trùng; có unique constraint/index và giao dịch. Chống chồng lịch bằng ràng buộc DB hoặc khóa giao dịch trên tài nguyên lớp/giáo viên sắp thứ tự ổn định, kiểm tra lại sau khóa. Test thực sự với request đồng thời; không chỉ khóa trên UI.
- Sửa lịch cố định: chọn ngày hiệu lực trong tương lai, preview phạm vi và xung đột, chỉ tác động các occurrence tương lai được sinh từ quy tắc. Không đụng buổi thủ công, buổi hủy/học bù, lịch đã điểm danh, lịch sử đã quyết toán hoặc hóa đơn.
- Phân biệt sửa một buổi với sửa lịch định kỳ. Không gom nhiều hành động phá hủy vào một nút; ghi audit.
- Nếu nhiều tenant dùng chung dữ liệu hạ tầng, tất cả query và constraint cần tôn trọng tenant. Không dùng tenant ID của request làm nguồn quyền.

## 3. Nghiệp vụ mới — hủy một buổi học

- Từ calendar hoặc chi tiết buổi học, chủ trung tâm mở drawer/modal Hủy buổi học. Hiển thị lớp, giáo viên, ngày/giờ; lý do tùy chọn hoặc bắt buộc theo quy tắc hiện tại, và lựa chọn xếp học bù sau đó hoặc ngay.
- Chỉ hủy một buổi được phép theo quy tắc nghiệp vụ (mặc định: buổi tương lai chưa có điểm danh/ghi nhận liên quan). Không xóa bản ghi và không hủy cả lớp. Trường hợp đã điểm danh/đã quyết toán: chặn kèm lý do, không tự sửa lịch sử.
- Lưu trạng thái hủy, thời điểm, người thực hiện, lý do nội bộ, audit before/after. Cập nhật calendar, dashboard, danh sách học bù, cổng giáo viên/phụ huynh từ dữ liệu thật.
- Buổi hủy không được đưa vào luồng điểm danh mới hay tính nhầm thành buổi đã dạy. Chặn điểm danh đồng thời với hủy bằng quy tắc trạng thái và giao dịch.
- Giáo viên/phụ huynh chỉ thấy trạng thái, lịch liên quan, thông báo chung phù hợp; không trả lý do hoặc ghi chú nội bộ trong DTO của vai trò không được phép. Không tạo email/SMS thật trong lượt này.
- Không tự động hoàn tiền, điều chỉnh hóa đơn hoặc xóa dữ liệu tài chính. Phải đọc nghiệp vụ tính học phí hiện có và bổ sung kiểm thử để hủy không gây thu trùng hoặc làm sai báo cáo.

## 4. Nghiệp vụ mới — xếp lịch học bù

- Sau khi hủy, đưa buổi chưa được thay thế vào danh sách "Cần xếp học bù". Có số lượng, lọc lớp/giáo viên/thời gian, tìm kiếm, trạng thái, thao tác xếp nhanh.
- Từ buổi hủy, mở drawer Học bù: hiển thị buổi gốc nằm ngay phía trên, lớp/giáo viên điền sẵn nhưng điều chỉnh nếu quyền và quy tắc hiện tại cho phép; chọn ngày/giờ mới, kiểm tra xung đột và xác nhận.
- Buổi học bù là một session độc lập, có quan hệ rõ và duy nhất với buổi hủy gốc (cùng tenant/lớp). Giữ cả hai bản ghi; một buổi gốc chỉ có một học bù đang hiệu lực. Link hai chiều trên chi tiết UI. Nếu hủy tiếp buổi bù, giữ lịch sử và đưa buổi gốc trở lại hàng chờ để xếp thay thế; không sinh chuỗi vô hạn. Nếu nghiệp vụ thực tế có hạn chế khác, ưu tiên ghi rõ và giữ dữ liệu nhất quán.
- Buổi bù chiếm khung lịch và cho phép điểm danh theo luồng hiện tại khi diễn ra. Khi có buổi bù hợp lệ, chuyển trạng thái hàng chờ; không nhân đôi session, lần điểm danh, hóa đơn hoặc tổng tiền. Không tự động gửi thông báo thật.
- Bảo vệ race condition khi hai quản trị viên xếp bù cho cùng một buổi; unique constraint phù hợp trạng thái hiệu lực, transactional validation, xử lý 409 hoặc lỗi nghiệp vụ theo chuẩn API hiện tại.

## 5. Backend, migration và bảo mật

- Dùng Spring Boot/PostgreSQL/Keycloak hiện hữu; không đổi kiến trúc, không thay RLS bằng filter frontend. Tạo migration kế tiếp dựa vào repo thật, additive và có kế hoạch rollback an toàn; kiểm tra migration trên DB mới và DB local được nâng cấp từ version hiện hành. Giữ dữ liệu cũ.
- Thiết kế các API thật tương ứng: calendar theo phạm vi; preview/commit lịch định kỳ; xem/sửa lịch tương lai; chi tiết session; hủy; danh sách học bù; preview/commit học bù. Tên endpoint, DTO, kiểu ID, lỗi và phân trang theo convention của repo; không mặc định tên bảng/route trong tài liệu này là tên thật.
- Thực thi RBAC và RLS ở backend/DB: quản trị trung tâm chỉ viết trong tenant mình, giáo viên xem các lớp được phân công và điểm danh buổi hợp lệ, phụ huynh chỉ thấy lịch và học phí của học viên liên kết. Ràng buộc FK tenant-aware, kiểm tra ID chéo tenant ngay cả khi biết ID. Không cấp quyền admin rộng, không làm lộ ghi chú hủy riêng.
- Dùng transaction, idempotency và audit hiện có; validate tất cả input; lỗi 409 có dữ liệu xung đột an toàn, không lộ tenant khác. Không log JWT, secrets, email thật, số điện thoại thật, nội dung nhạy cảm.
- Đảm bảo tích hợp được với nhập Excel, lớp/học viên, tài khoản, điểm danh, học phí, dashboard, báo cáo và nhắc học phí. Không gỡ bỏ tính năng đang chạy.

## 6. Giao diện EduNest Signature — đồng bộ thật, không dựng thêm web mẫu

Tham chiếu project Stitch và thiết kế hệ thống Signature. Hướng thiết kế navy/cobalt, nền neutral ấm sáng, chữ tương phản cao, logo EduNest riêng; xanh lá chỉ biểu thị trạng thái tích cực. Ưu tiên cấu trúc có nhịp điệu, phân cấp rõ, không lạm dụng gradient, card lặp lại hay badge trang trí. Giữ bản sắc riêng và cảm giác SaaS thực tế, không sao chép nguyên giao diện hãng khác.

### 6.1 Màn hình tất yếu
- Design System: tokens màu/spacing/typography/radius/shadow, button, input, combobox, table, chips, status, dialog/drawer, empty/error/loading/success.
- Tổng quan chủ trung tâm desktop/mobile: ưu tiên việc cần làm hôm nay, lịch sắp tới, số buổi hủy chưa có lịch bù; các điểm điều hướng thực sự hoạt động.
- Quản lý lớp: thao tác tạo lịch định kỳ trực tiếp từ lớp.
- Lịch học tuần desktop đầy đủ 7 cột, bộ lọc lớp/giáo viên, chuyển tuần/tháng/ngày phù hợp, trạng thái rõ với legend ngắn gọn. Lịch mobile là agenda từng ngày, không ép 7 cột vào màn hình nhỏ; ngày chọn và điều hướng tuần luôn dễ thấy.
- Mẫu 07b Thiết lập lịch học cố định: thông tin lớp/giáo viên, lịch từng thứ, ngày hiệu lực, xem trước, xung đột, tổng số buổi, xác nhận. Mẫu 07c Chi tiết buổi học: dữ liệu thời gian, trạng thái, liên kết học bù/buổi gốc, hành động phù hợp quyền. Mẫu 07d Hủy một buổi: xác nhận rõ tác động. Mẫu 07e Xếp học bù: khung giờ và kiểm tra xung đột. Mẫu 07f Danh sách cần xếp học bù desktop/mobile: lọc, trạng thái và thao tác nhanh.
- Tổng quan giáo viên/phụ huynh: phản ánh lịch mới, hủy, học bù và dữ liệu đúng quyền; không lộ ghi chú nội bộ. Phụ huynh chọn học viên liên kết khi có nhiều người.
- Áp dụng cùng design system cho đăng ký, đăng nhập, xác minh email, quản lý tài khoản (nghiệp vụ hiện có đã ổn), học viên, lớp, điểm danh, học phí, công nợ, nhắc phí, báo cáo, cài đặt. Không thay đổi hành vi ngoài phạm vi nghiệp vụ đã duyệt. Giữ mẫu email nhắc phí có kỳ học, hạn đóng, tiền đã trả, còn phải đóng và tổng.

### 6.2 Tiêu chí tương tác chi tiết
- Combobox tìm kiếm lớp/giáo viên/học viên, chọn bằng bàn phím hoặc chạm; hiển thị mã/tên/dòng phụ hữu ích; menu tự chọn vị trí phù hợp, không bị card/modal cắt, không cần cuộn ngang.
- Form có nhãn rõ, autofill hợp lý, lỗi cạnh trường, nút lưu đúng ngữ cảnh, disable lúc gửi, Ctrl/keyboard tương thích; giữ giá trị khi validation lỗi. Không hỏi lại thông tin đã biết; không tự chọn một lớp/giáo viên sai.
- Tên dài tiếng Việt xuống dòng hợp lý, không bị nuốt; nếu rút gọn phải xem đầy đủ được. Toolbar wrap; table mobile chuyển sang list/cards theo ngữ cảnh. Modal/drawer có focus trap, Escape, nút action sticky, không che nội dung.
- Trạng thái hủy/học bù bổ sung nhãn hoặc icon, không chỉ khác màu. Trạng thái tải, empty, server error, cảnh báo xung đột, thành công đều có thật (không placeholder).
- Mục tiêu UX: tạo buổi lẻ vẫn khoảng 4 thao tác trong kịch bản đã có; tạo định kỳ một lần thay vì nhập lặp; hủy buổi -> xếp bù ngay hoặc để sau, thao tác tối thiểu nhưng có xác nhận. Nhắc học phí giữ luồng chọn -> preview/xác nhận nhanh.
- Responsive nghiệm thu width 320, 375, 390, 768, 1024, 1280, 1440; zoom 125% desktop. Không tràn ngang toàn trang, không clipping text/controls, không cắt cột Chủ nhật, không overlay header lên form; kiểm tra keyboard/focus/contrast. Không dùng dữ liệu thật để screenshot.

## 7. Bộ test bắt buộc (bổ sung vào suite hiện có)

1. Lịch Thứ Hai/Thứ Tư từ 04/01/2027 đến 31/03/2027: 26 buổi; giờ mỗi thứ khác nhau. Nếu đúng một buổi xung đột thì preview 25 hợp lệ + 1 xung đột. Commit theo lựa chọn rõ ràng và DB khớp đúng số lượng.
2. Preview không thay đổi DB; commit lặp/double-click/concurrent không nhân đôi. Xung đột teacher/class kể cả phát sinh sau preview, buổi liền kề không xung đột.
3. Sửa lịch từ ngày tương lai, bảo toàn buổi cũ và buổi thủ công. Không sửa buổi đã điểm danh hoặc lịch sử hóa đơn.
4. Hủy một buổi chưa điểm danh: lịch/queue/dashboard đồng bộ, audit chính xác, không xóa session; chặn hủy buổi đã điểm danh và chặn điểm danh buổi hủy. Kiểm tra hai request đồng thời.
5. Xếp bù gắn đúng buổi đã hủy, chặn lớp/tenant sai và xung đột, không tạo học bù hiệu lực trùng. Hủy buổi bù -> queue xuất hiện lại, giữ lịch sử. Điểm danh buổi bù và kiểm tra tuition không thu trùng.
6. Hai tenant có lịch trùng giờ hợp lệ độc lập; chặn đọc/ghi chéo tenant qua ID, API và DB RLS; giáo viên không xem lớp ngoài phân công; phụ huynh không xem học viên ngoài liên kết hoặc ghi chú nội bộ.
7. Regression đăng ký, đăng nhập, logout, tạo/cấp/khóa tài khoản, học viên, Excel, lớp, điểm danh, học phí/báo cáo, nhắc phí, audit. SMS sandbox/test-only, gửi thật tắt; email local mock, không gửi thật.
8. Chạy backend integration với PostgreSQL thật (không thay bằng H2 nếu dự án dựa RLS), frontend tests, TypeScript typecheck, build, browser E2E. Chạy migration nâng cấp và test concurrency thực.
9. Browser dùng dữ liệu demo và tài khoản đúng role; chụp desktop/mobile tất cả màn nghiệp vụ mới và màn chính. Kiểm tra 7 cột desktop, mobile agenda, form tên dài, popup không bị cắt và các trạng thái lỗi/xung đột. Có thể dùng công cụ browser local sẵn trong Codex; không gắn plugin/script chưa xác minh.

## 8. Bàn giao và nghiệm thu

Cuối cùng mới khởi động bản local và mở route lịch học. Cung cấp tài khoản demo an toàn (không in mật khẩu production), cách trải nghiệm từng luồng và tên DB demo. Lưu báo cáo:
- files/migrations/API/route/component thực tế đã sửa;
- kết quả kiểm thử thật từng nhóm, số pass/fail, regression và screenshot before/after;
- kiểm chứng record, RLS, audit, chức năng chống trùng và ảnh lịch học ở các kích thước;
- bảng đối chiếu màn hình Stitch và màn hình triển khai;
- quyết định nghiệp vụ bổ sung và những gì chưa đạt;
- xác nhận không thay đổi AWS, không gửi thông báo thật, không tạo chi phí.

Chỉ báo hoàn thành khi đã đưa tính năng vào code thật và chạy được. Nếu bị chặn do thiếu file, thiết kế, môi trường hoặc test, báo đúng blocker và việc đã hoàn thành; không tự tuyên bố PASS hoặc PRODUCTION READY. Giữ verifiable evidence. Đợi chủ dự án nghiệm thu local trước khi đề xuất triển khai AWS.
