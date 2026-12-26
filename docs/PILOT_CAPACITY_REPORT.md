# Sức chứa pilot EduNest

**Chưa xác nhận số người dùng đồng thời trên EC2 t3.small hoặc Lightsail 2 GB.** Hai chủ trung tâm là phạm vi tham gia. Số học viên và tỷ lệ giáo viên/phụ huynh hoạt động cùng giờ còn cần chủ dự án xác nhận. Kết quả 7A.1 dùng hai phiên quản trị cho VU và giữ vai trò baseline cgroup.

## Dataset và tải nghiệm thu đề xuất

| Hạng mục | Mỗi tenant tổng hợp |
|---|---|
| Quy mô giả định | 100 học viên, 6 lớp, 4 giáo viên, 75 tài khoản phụ huynh, 1 quản lý và ít nhất một lượt điểm danh cho mỗi lớp |
| Danh tính và dữ liệu | Login riêng theo role, mỗi tenant có lịch, ghi danh, điểm danh, hóa đơn đã/chưa thanh toán, audit và queue có dữ liệu |
| Queue | Fixture xử lý được bằng test transport. Gồm accepted, permanent rejection, retry, UNKNOWN, biên quota theo tenant/toàn hệ thống và tin nhiều segment |

| Đồng thời | Phân bổ phiên kiểm thử |
|---:|---|
| 2 | 1 quản lý tenant A, 1 giáo viên tenant B |
| 5 | 1 quản lý, 2 giáo viên, 2 phụ huynh |
| 10 | 2 quản lý, 3 giáo viên, 5 phụ huynh |
| 20 | 2 quản lý, 6 giáo viên, 12 phụ huynh |

Mỗi VU dùng một phiên Keycloak độc lập. Phân vai qua cả hai tenant. Đo refresh/logout, API theo vai trò và các flow ghi của quản lý/giáo viên. Dùng ID tổng hợp của tenant còn lại trong kịch bản từ chối và kiểm tra readback. Ở 10 VU lặp workbook sát giới hạn và backup. Tách thống kê lỗi dự kiến khỏi lỗi của luồng hợp lệ. Restore ở đích cô lập và đối soát snapshot với dữ liệu lúc backup. Kiểm tra queue qua transport giả và audit event sau restore.

## Quyết định pilot

Giữ giới hạn tổ chức dự kiến ở hai trung tâm trong giai đoạn nghiệm thu và để số đồng thời ở trạng thái **NOT VERIFIED**. Nếu VM đạt, chọn bậc cao nhất đạt p95 ≤ 500 ms, dự phòng RAM, tính toàn vẹn và ổn định qua soak. Lab container xác nhận lô 250 dòng và phát hiện lỗi timeout với lô 9.900 dòng dù DB đã commit. Dùng khoảng 250 dòng mỗi lô làm ngưỡng thao tác tạm thời, nhập tuần tự ngoài giờ và đối soát sau timeout. Nếu tải thông thường vẫn vượt khả năng 2 GiB, giữ demo cục bộ hoặc cân nhắc gói lớn hơn khi AWS đủ điều kiện và chủ dự án duyệt. Giữ nguyên các kiểm soát bảo mật.

QEMU VM đã đạt tải đọc giới hạn **10 VU ở khoảng 20 request/giây trong 30 phút** với 602,18 MiB MemAvailable tối thiểu. Bậc **20 VU** chỉ chạy 20 giây ở cùng giới hạn 20 request/giây. Số VU từ sáu danh tính tổng hợp đo phiên độc lập. Giữ pilot trong hai trung tâm, tránh áp tải 20 VU như cam kết sức chứa dài hạn. Soak đầu sau Excel lớn có cửa sổ p95 568,95 ms, vì vậy không xếp nhập tệp lớn đồng thời vào cấu hình đề xuất. [Số liệu trên VM](FULL_VM_2GB_BENCHMARK.md)

[Biên bản 7A.2](PHASE_7A2_REPORT.md) · [Quy trình full VM](FULL_VM_2GB_BENCHMARK.md)

## Phạm vi chốt pilot

Định cỡ hiện hành dựa trên hai tenant tổng hợp gốc và profile 2 GiB. Kết quả 10 VU đọc, test ramp ngắn và giới hạn Excel 250 dòng là bằng chứng của từng kịch bản. Giữ mức hai trung tâm trong lên kế hoạch. Tải ghi, p95 theo cửa sổ, số RAM khả dụng và các blocker xem [benchmark VM](FULL_VM_2GB_BENCHMARK.md) và [gate 7D](PHASE_7D_SECURITY_RELEASE_REPORT.md).

## Cập nhật remediation 7D

Không mở rộng phạm vi pilot dựa trên EXPLAIN. Chờ hai lượt mixed đạt p95 ≤ 500 ms trên 2 GiB. Kết quả cũ giữ nguyên. [Nghiệm thu](FINAL_RELEASE_ACCEPTANCE_REPORT.md)
