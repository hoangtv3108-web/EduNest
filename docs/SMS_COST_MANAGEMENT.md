# Quản lý segment và chi phí SMS

Thuật toán GSM-7 phân biệt ký tự cơ bản 1 septet và ký tự mở rộng 2 septet. Khi có ký tự ngoài GSM, tính theo đơn vị UTF-16 dùng cho dự trù UCS-2. Tin một phần dùng giới hạn 160 hoặc 70 đơn vị. Tin ghép dùng 153 hoặc 67 đơn vị, giữ ký tự mở rộng hoặc cặp surrogate trong cùng phần. Tính sau khi thay Brandname, không tự bỏ dấu. Worker chỉ gửi mẫu tối đa ba segment. Các ngoại lệ theo mạng hoặc tính năng chuyển đổi encoding của gateway cần xác minh khi thử Brandname. [Giới hạn ký tự Twilio](https://www.twilio.com/docs/glossary/what-sms-character-limit)

Dự trù tháng cộng số segment giữ chỗ của mọi SMS attempt, gồm thử lại và UNKNOWN. Khi provider trả số segment cao hơn dự trù, dùng số cao hơn cho giới hạn kế tiếp. Giữ chỗ bằng giao dịch có khóa hàng cài đặt tenant trước khi tạo attempt, nên các instance không cùng dùng một phần ngân sách. Theo dõi ngày/tháng theo giờ Việt Nam. Giá dự trù mỗi segment do tenant nhập từ báo giá đã xác minh, mặc định để trống. Ngân sách VNĐ bắt buộc đi cùng giá VNĐ.

Chi phí thực lấy từ Message Resource nếu có, giữ nguyên đồng tiền nhà cung cấp. Chi phí thực VNĐ có thể nâng phần giữ chỗ. Chi phí ngoại tệ được hiển thị theo đồng tiền gốc và không tự quy đổi vào giới hạn VNĐ. Có cảnh báo khi dùng từ 80% giới hạn. Giới hạn là quyết định giữ chỗ trước gửi. Chênh lệch thanh toán phía nhà cung cấp có thể làm tăng số cuối sau khi đã gửi, nên cần đối chiếu hóa đơn nhà cung cấp và ngưỡng hạn mức tài khoản.

Không mặc định attempt lỗi miễn phí. Tổng dự trù không phải số tiền đã thanh toán và không phải số dư credit. [Message Resource và trường giá](https://www.twilio.com/docs/messaging/api/message-resource)
