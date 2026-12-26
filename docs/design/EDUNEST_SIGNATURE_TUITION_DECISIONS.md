# EduNest Signature — Quy tắc học phí và thanh toán

## Đối chiếu bản hiện tại

- Bản demo local đang ở Flyway V15. Truy vấn chỉ đọc trên hai tenant demo ghi nhận 96 hóa đơn, trong đó 78 đã được xác nhận thanh toán và có ngày thanh toán. Có 18 hóa đơn chưa được xác nhận. Không thấy nhãn kỳ ngoài mẫu đã kiểm hoặc nhóm hóa đơn trùng theo ghi danh và nhãn chuẩn hóa. Kết quả chỉ áp dụng cho hai tenant demo. Theo hồ sơ nạp mẫu, 12 hóa đơn thanh toán một phần chưa được nhập.
- Kỳ thu hiện là chuỗi trên từng hóa đơn. Tính phí dùng toàn bộ buổi còn hiệu lực của lớp nhân với đơn giá hiện tại, kể cả buổi ngoài kỳ. API thanh toán hiện chuyển đổi trạng thái của cả hóa đơn và lưu ngày. Audit ghi thao tác nhưng schema chưa lưu giao dịch thu, giảm hay hoàn.
- Báo cáo hiện nhóm hóa đơn theo hạn đóng. Mẫu nhắc học phí coi các hóa đơn còn mở là chưa đóng đồng nào. Cả báo cáo, công nợ và thông báo cần lấy số liệu từ cùng nghiệp vụ tính dư nợ.
- V15 đã liên kết từng buổi học bù với buổi gốc. Hồ sơ ghi danh có ngày bắt đầu và trạng thái, chưa có lịch sử đầy đủ về ngày hiệu lực nghỉ hoặc chuyển lớp.

## Phương án được chủ dự án phê duyệt

| # | Quyết định | Đề xuất |
|---|---|---|
| 1 | Kỳ thu, hóa đơn và số buổi | Kỳ thu theo tháng lịch của trung tâm, múi giờ Việt Nam. Mỗi ghi danh có tối đa một hóa đơn cho một kỳ. Thu theo các buổi trong phạm vi ghi danh, áp dụng đơn giá đã chốt khi lập hóa đơn. Buổi còn hiệu lực được tính kể cả khi chưa điểm danh. Buổi hủy chưa có lịch bù được bỏ khỏi bản tính nháp. Chuỗi buổi gốc và buổi bù chỉ tính một lần, theo kỳ của buổi gốc kể cả khi buổi bù sang tháng khác. Yêu cầu ngày hiệu lực khi nghỉ hoặc chuyển lớp. Các hồ sơ cũ thiếu ngày hiệu lực cần đối chiếu trước khi tính lại. Hóa đơn đã phát hành chỉ đổi số tiền qua điều chỉnh có audit. |
| 2 | Miễn giảm, thu và hoàn | Quản trị viên ghi nhận miễn giảm bằng số tiền VNĐ và lý do. Tổng giảm không vượt phí gốc. Dư nợ bằng phí gốc trừ mức giảm, trừ tiền thu ròng. Thu ròng bằng tổng khoản thu trừ tổng khoản hoàn. Nếu giảm làm số phải thu thấp hơn số đã đóng, xử lý bằng khoản hoàn được liên kết, trong cùng giao dịch khi cần. Khoản hoàn luôn tham chiếu lần thu gốc, với giới hạn bằng số tiền chưa hoàn của lần thu đó. Hoàn do thu nhầm làm công nợ tăng lại. Hoàn vì giảm nghĩa vụ cần kèm điều chỉnh giảm tương ứng. Khoản thu vượt dư nợ bị từ chối. |
| 3 | Khóa sổ | Quản trị viên khóa kỳ sau khi kiểm tra đối chiếu. Số liệu và dư nợ tại thời điểm khóa được lưu để tra cứu. Khoản nợ cũ vẫn thu được trong kỳ đang mở. Hoàn tiền và điều chỉnh liên quan đến hóa đơn kỳ đã khóa được ghi trong kỳ đang mở, có tham chiếu chứng từ gốc. Số liệu đã chốt của kỳ cũ được giữ nguyên. Dư nợ hiện tại vẫn phản ánh các giao dịch mới. |
| 4 | Ngày giao dịch, quyền và phiếu thu | Giữ vai trò quản trị trung tâm cho các thao tác ghi tài chính. Phụ huynh xem hóa đơn và phiếu thu của học viên đã liên kết. Phiếu thu nội bộ có số riêng theo trung tâm và năm, một phiếu cho mỗi lần thu, xem và in từ trình duyệt. Khoản hoàn có chứng từ riêng liên kết phiếu thu. Ngày giao dịch mặc định là hôm nay, cho ghi ngày quá khứ trong kỳ mở với lý do. Ghi nhận ngày giờ thao tác riêng trong audit. Tiền mới dùng VNĐ nguyên, dữ liệu cũ giữ độ chính xác đang lưu. |
| 5 | Báo cáo và nhắc học phí | Báo cáo kỳ thu trình bày phát sinh, miễn giảm, đã đóng ròng và còn phải đóng theo kỳ học phí. Báo cáo dòng tiền trình bày thu, hoàn và thu ròng theo ngày giao dịch. Báo cáo đã khóa tra số liệu tại thời điểm khóa. Email trình bày kỳ thu, số phải đóng sau giảm, tiền đã đóng ròng và dư còn thiếu. Dispatcher kiểm tra lại dư nợ trước khi gửi và giữ cơ chế chống gửi trùng hiện có. |
| 6 | Chuyển đổi dữ liệu cũ | Giữ nguyên ID, nhãn gốc, số tiền, trạng thái và ngày đã lưu. Dùng số dư đầu kỳ có nhãn nguồn lịch sử. Chỉ tính vào dòng tiền lịch sử khi có ngày lưu được đối chiếu, với nhãn số liệu chuyển đổi. Các dòng cũ thiếu ngày hoặc có kỳ trùng, không rõ nghĩa được đưa vào danh sách đối chiếu. Không sinh phiếu thu, phương thức thanh toán hay các lần đóng lịch sử khi thiếu chứng từ. Giữ 12 hóa đơn đóng một phần ngoài hệ thống đến khi có nguồn đối chiếu được duyệt. |

## Kiểm thử sau phê duyệt

- Kiểm thử trên PostgreSQL riêng và bản sao dữ liệu demo V15. Đối chiếu số hóa đơn và số dư trước và sau chuyển đổi. Kiểm tra điều kiện khóa sổ, giới hạn thanh toán, giới hạn hoàn, ghi đồng thời, gửi lại yêu cầu và truy cập qua hai tenant.
- Kiểm tra phiên Chrome cho quản trị và phụ huynh. Nghiệm thu chi tiết hóa đơn, ghi thu, miễn giảm, hoàn, lịch sử, phiếu in, khóa sổ và màn hình điện thoại. Đối chiếu cùng dữ liệu trên email thử và các báo cáo.
- Bằng chứng của bản Signature trước Phase 3 được giữ. Các thay đổi và kết quả sau phê duyệt được ghi tại [hồ sơ bàn giao](../RESUME_STATE.md).
