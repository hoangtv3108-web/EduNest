# Độ tin cậy nhập Excel

## Hiện tượng và sửa lỗi

Phase 7A.2 đã tái hiện workbook 9.900 dòng nhận HTTP 504 sau 60,05 giây rồi commit đủ học viên và biên nhận. Browser có timeout 30 giây nên người dùng có thể mất phản hồi đầu tiên còn sớm hơn. [Log lịch sử](../evidence/phase7a2-full-vm/container-excel-retest/lab.log)

Giao diện báo **chưa xác định kết quả** khi mất kết nối, hết thời gian, gặp 5xx hoặc nhận phản hồi thành công thiếu nội dung xác nhận. Người dùng có thể chọn lại chính tệp gốc để tra biên nhận kể cả sau khi tải lại trang.

`POST /api/hoc-vien/excel/import-status` nhận JSON với `sha256` là 64 ký tự hex viết thường. Trình duyệt tính hash từ byte tệp bằng Web Crypto trên HTTPS. API chỉ dành cho `CENTER_ADMIN`, lấy tenant từ phiên đã xác thực, đọc dưới FORCE RLS và trả `Cache-Control: no-store`.

| Trạng thái | Ý nghĩa |
|---|---|
| `COMMITTED` và `receipt.sha256` | DB đã có biên nhận nhìn thấy được. Biên nhận và dữ liệu hợp lệ commit cùng giao dịch |
| `NOT_CONFIRMED` với receipt rỗng | Chưa thấy biên nhận. Giao dịch có thể đang chạy, bị rollback, hoặc chưa tới server |
| HTTP 400 hoặc 403 | Hash sai định dạng hoặc tài khoản thiếu quyền. UI không diễn giải lỗi tra cứu là kết quả của lần nhập |

API dùng biên nhận V6 hiện có. Backend dùng khóa theo tenant để giữ tính idempotent khi gửi lại đúng byte. Tệp lưu lại với byte khác có thể có hash mới. Các quy tắc kiểm tra dữ liệu, giới hạn multipart 2 MiB và ngưỡng 10.000 dòng giữ nguyên. Gợi ý vận hành cho pilot là lô khoảng 250 dòng, nhập tuần tự và lưu tệp gốc đến khi đối soát xong. Việc áp dụng giới hạn nhỏ hơn ở server cần chủ dự án quyết định.

## Kiểm chứng

Bài tích hợp tra cùng hash trước và sau import đồng thời, kiểm tra teacher/parent bị chặn, admin tenant khác nhận `NOT_CONFIRMED` và hash sai nhận HTTP 400. Bài UI kiểm tra HTTP 504, tra chưa thấy biên nhận rồi xác nhận khi biên nhận xuất hiện. Lượt Windows đạt 74 backend và 45 frontend. Bài 9.900 dòng qua VM vẫn là gate riêng trước 7E. [Backend](../evidence/phase7a2-full-vm/final-execution/backend-test-package.log) · [Frontend](../evidence/phase7a2-full-vm/final-execution/frontend-final.log)

Trên VM, lô 250 dòng nhận HTTP 200 và biên nhận sau khoảng 2,60 giây, retry tạo 0 học viên. Lô 9.900 dòng hết thời gian chờ 30 giây tại client và vẫn `NOT_CONFIRMED` sau 185,29 giây trong cửa sổ đầu. Lượt tra sau commit xác minh `COMMITTED` với đúng hash. Gửi lại đúng byte trả 0 học viên mới và giữ số học viên tenant ở 10.250. Đây là PASS cho đối soát và idempotency sau mất phản hồi. Lô 9.900 dòng vẫn FAIL về thời gian phản hồi đồng bộ. [Log cửa sổ đầu](../evidence/phase7a2-full-vm/final-execution/vm-workload-final.log) · [Biên nhận thực tế](../evidence/phase7a2-full-vm/final-execution/soak-resume/vm-workload-final.log)

## Chính sách release 7D

Mặc định 2 GiB nhận tối đa 250 dòng dữ liệu, chia lô tuần tự. Profile 4 GiB giữ giới hạn 10.000 và quy tắc định dạng. Backend kiểm tra giới hạn trước giao dịch ghi. UI lấy cấu hình theo API trước khi cho thao tác tải tệp. File vượt ngưỡng bị từ chối, kể cả các dòng đủ điều kiện nhập. Biên nhận SHA-256 đã commit được ưu tiên tra cứu để file lịch sử 9.900 dòng vẫn retry an toàn sau khi giảm giới hạn.

| Tình huống | 2 GiB | 4 GiB |
| --- | --- | --- |
| 1 / 249 / 250 dòng | Chấp nhận | Chấp nhận |
| 251 / 9.900 dòng mới | Từ chối | Chấp nhận |
| 10.001 dòng | Từ chối | Từ chối |

Regression PostgreSQL và kiểm thử workbook xác minh duplicate, ngày sai, đồng thời, receipt khác tenant, trạng thái trước và sau commit và rollback khi dòng sau xung đột với phụ huynh đã có. Phép đo 2 GiB xác minh tệp 251 dòng không tạo học viên/biên nhận, 250 dòng commit một lần, retry tạo 0 bản ghi và tenant khác thấy `NOT_CONFIRMED`. Lượt lịch sử xác minh trường hợp client hết thời gian rồi tìm thấy receipt 9.900 dòng. [Regression backend](../evidence/phase7d-pre-cloud/backend-rollback-regression.log) · [Log VM](../evidence/phase7d-pre-cloud/mixed/vm-workload-final.log) · [Chính sách pilot](PILOT_OPERATION_POLICY.md)

Kiểm thử timeout độc lập trên release 7D dùng một dòng tổng hợp và giữ khóa ghi tenant tạm thời. PostgreSQL ghi nhận giao dịch import đợi khóa. Client hết 4,5 giây khi giao dịch vẫn đợi, receipt là `NOT_CONFIRMED` và không có học viên mới nhìn thấy. Sau khi nhả khóa, cùng lần gửi commit một học viên, lần gửi lại tạo 0 và tenant khác vẫn thấy `NOT_CONFIRMED`. Snapshot kiểm tra restore được chụp trước dòng kiểm thử thêm này. [Log timeout trên VM](../evidence/phase7d-pre-cloud/excel-timeout/vm-workload-final.log)

Hai test tích hợp duplicate/concurrent, lỗi ngày và rollback chạy lại với cấu hình backend 250 trên PostgreSQL cô lập, kết quả 2/2 PASS. Suite mặc định 10.000 có 84 test đạt. [Hai test cấu hình 250](../evidence/phase7d-pre-cloud/excel-250-db-regression.log)
