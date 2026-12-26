---
name: "EduNest Signature"
description: "Hệ thống thiết kế SaaS quản lý trung tâm giáo dục đa điểm tại Việt Nam — kết hợp thanh điều hướng bên trái rõ nhãn, bảng biểu biên tập tinh gọn và trung tâm hành động trực diện."
---

## Overview

**EduNest Signature** là nền tảng quản trị vận hành thực tế dành cho các trung tâm giáo dục quy mô nhỏ và vừa tại Việt Nam (Anh ngữ, Toán tư duy, Luyện thi, STEM). Hệ thống được thiết kế cho người dùng không chuyên về kỹ thuật: giáo vụ, quản lý cơ sở, giáo viên và phụ huynh.

Triết lý thiết kế hợp nhất ba thế mạnh cốt lõi:
- **Điều hướng bền vững (Command Rail):** Thanh bên trái nền Navy đậm (`#14243D`) luôn hiển thị biểu tượng kèm nhãn tiếng Việt rõ ràng theo nhóm chức năng; trên di động chuyển thành ngăn kéo (drawer) dễ chạm (tối thiểu 44px).
- **Nhịp điệu biên tập (Editorial Ledger):** Tiêu đề tinh tế với phông chữ serif hỗ trợ tiếng Việt (`Crimson Pro`), bảng dữ liệu cấu trúc mạch lạc, khoảng thở hợp lý trên nền giấy ấm (`#F6F5F0`).
- **Ưu tiên hành động (Studio Split):** Trang tổng quan đặt các việc cần xử lý ngay trong ngày (điểm danh ca sắp tới, nhắc học phí quá hạn) ở vị trí dễ thao tác nhất, tránh các khối thẻ trang trí vô nghĩa.

### Brand Mark (Biểu trưng EduNest)
Biểu trưng hình học tối giản kích thước `28x28px` (hoặc `32x32px`), kết hợp hình ảnh **trang sách mở** (nét mảnh 1.75px, góc bo 2px) ôm lấy **tổ chim/vòng cung bảo vệ** ở đáy. Luôn sử dụng đơn sắc (`#2856D9` trên nền sáng hoặc `#FFFFFF` trên nền Navy `#14243D`), không dùng hiệu ứng đổ bóng hay chuyển sắc (gradient).

### Do's and Don'ts
- **Nên:** Giữ nhãn tiếng Việt tự nhiên, súc tích; dùng `tabular-nums` cho mọi số tiền VNĐ, ngày tháng (`DD/MM/YYYY`), mã học viên và tỷ lệ chuyên cần.
- **Nên:** Giữ nguyên quy trình 4 bước tạo lịch học và quy trình 2 bước chọn lọc → xem trước & xác nhận gửi nhắc học phí.
- **Không được:** Dùng màu xanh lá làm màu chủ đạo (chỉ dùng xanh lá cho trạng thái thành công/đã thanh toán/có mặt).
- **Không được:** Dùng gradient trang trí, thẻ lặp lại vô nghĩa, huy hiệu trang trí, hoặc bịa đặt kênh Zalo / gửi SMS thật (chỉ hỗ trợ Email chính thức và eSMS Sandbox thử nghiệm).
- **Không được:** Để tràn ngang toàn trang ở bất kỳ kích thước màn hình nào (`1440px`, `1280px`, `1024px`, `768px`, `390px`, `375px`, `320px`).

---

## Colors

Bảng màu lấy **Cobalt chủ đạo (`#2856D9`)** cho hành động chính, **Ink Navy (`#14243D`)** cho văn bản tiêu đề và thanh điều hướng, đặt trên **nền giấy ấm (`#F6F5F0`)** và bề mặt **trắng tinh (`#FFFFFF`)** để giảm mỏi mắt khi làm việc với bảng biểu cả ngày. Màu xanh lá (`#15803D`) chỉ xuất hiện ở nhãn trạng thái thành công.

```yaml
colors:
  primary: "#2856D9"
  on-primary: "#FFFFFF"
  primary-soft: "#EFF0FF"
  on-primary-soft: "#1E3FA8"
  navy: "#14243D"
  on-navy: "#FFFFFF"
  navy-soft: "#21314A"
  surface: "#F6F5F0"
  surface-lowest: "#FFFFFF"
  surface-low: "#F2F1EC"
  surface-high: "#E3E3DE"
  on-surface: "#14243D"
  on-surface-muted: "#4B5565"
  outline: "#CBD2DE"
  outline-strong: "#8791A2"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-soft: "#DCFCE7"
  on-success-soft: "#14532D"
  warning: "#9B4500"
  on-warning: "#FFFFFF"
  warning-soft: "#FFEDE5"
  on-warning-soft: "#532200"
  error: "#B91C1C"
  on-error: "#FFFFFF"
  error-soft: "#FFEDEA"
  on-error-soft: "#690005"
```

---

## Typography

Hệ thống chữ ưu tiên **khả năng đọc tiếng Việt chuẩn xác** ở mọi cỡ chữ (dấu thanh không bị dính hoặc lệch). **Crimson Pro** dùng có tiết chế cho tiêu đề trang lớn và con số tài chính trọng điểm; **Be Vietnam Pro** đảm nhiệm toàn bộ giao diện, bảng biểu, biểu mẫu và nút bấm; **Source Code Pro** hiển thị mã lớp, mã học viên và số tiền VNĐ thẳng hàng.

```yaml
typography:
  display-lg:
    fontFamily: "Crimson Pro"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Crimson Pro"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Crimson Pro"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

---

## Layout & Spacing

Bố cục sử dụng lưới **4px / 8px** chặt chẽ. Trên máy tính (`1440px`, `1280px`, `1024px`), thanh điều hướng bên trái cố định `240px` (thu gọn còn `220px` ở `1024px`), vùng nội dung chính tối đa `1200px` với lề `24px`. Trên máy tính bảng (`768px`) và điện thoại (`390px`, `375px`, `320px`), thanh bên chuyển thành ngăn kéo mở từ nút menu đầu trang; các bảng dữ liệu dùng vùng cuộn ngang có chủ đích (`overflow-x-auto`) hoặc chuyển thành thẻ bản ghi rõ nút hành động; mọi vùng chạm đạt tối thiểu `44x44px`.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  base: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
```

---

## Elevation & Depth

Giao diện ưu tiên **độ sâu phẳng dựa trên sắc độ bề mặt và đường viền mảnh** (`1px solid #CBD2DE`) thay vì bóng đổ nặng. Nền tổng thể `#F6F5F0` làm nổi bật các vùng làm việc `#FFFFFF` và `#F2F1EC`. Chỉ dùng bóng đổ nhẹ (`0 8px 24px rgba(20, 36, 61, 0.12)`) cho danh sách thả xuống (combobox), hộp thoại và ngăn kéo trượt nổi.

---

## Shapes

Ngôn ngữ hình khối tiết chế, chuyên nghiệp với góc bo nhỏ đến vừa phải, tránh cảm giác bo tròn thái quá.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

---

## Motion & Micro-interaction

Chuyển động nhanh, dứt khoát và không gây xao nhãng. Mọi trạng thái di chuột và bàn phím phản hồi trong `120ms`; ngăn kéo và hộp thoại mở trong `200ms` với đường cong giảm tốc tự nhiên. Tôn trọng `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

---

## Voice & Content Strategy

- **Giọng văn:** Rõ ràng, điềm tĩnh, hướng dẫn trực tiếp bằng tiếng Việt phổ thông cho người quản lý trung tâm. Tránh từ ngữ kỹ thuật hoặc thuật ngữ Anh không cần thiết.
- **Nhãn nút bấm:** Bắt đầu bằng động từ cụ thể (`Tạo buổi học`, `Lưu điểm danh`, `Gửi nhắc học phí`, `Mời tài khoản`), không dùng `OK` hay `Gửi đi` chung chung.
- **Định dạng số & ngày:** Tiền tệ dùng dấu chấm phân cách hàng nghìn kèm ký hiệu `₫` (ví dụ `2.400.000 ₫`); ngày dùng `DD/MM/YYYY` (ví dụ `23/12/2026`); giờ dùng 24h (`17:45 – 19:15`).
- **Trạng thái rỗng & lỗi:** Luôn nêu rõ lý do và gợi ý bước tiếp theo (ví dụ: *"Chưa có học viên nào khớp từ khóa — thử tìm theo số điện thoại phụ huynh hoặc xóa bộ lọc"*).

---

## Role Navigation & 19-Screen Inventory

### Phân quyền điều hướng (Role Navigation)
1. **Chủ trung tâm / Quản lý (Owner/Admin):** Truy cập đầy đủ 4 nhóm: *Vận hành* (Tổng quan, Lịch học tuần, Điểm danh, Lớp học), *Con người* (Học viên, Giáo viên), *Tài chính* (Học phí & Thu tiền, Công nợ quá hạn, Nhắc học phí, Cài đặt nhắc phí, Lịch sử nhắc phí), *Hệ thống* (Báo cáo, Tài khoản & Phân quyền, Cài đặt trung tâm).
2. **Giáo viên (TEACHER):** Cổng giáo viên thu gọn gồm: Lịch dạy của tôi, Điểm danh lớp phụ trách, Danh sách học viên lớp.
3. **Phụ huynh (PARENT):** Cổng phụ huynh thân thiện di động gồm: Lịch học của con (hỗ trợ nhiều học viên liên kết), Tình hình chuyên cần, Học phí & Lịch sử thanh toán.

### Danh mục 19 màn hình cốt lõi
1. Đăng nhập & Đăng ký / Trạng thái xác thực (`Auth`) — Desktop & Mobile
2. Tổng quan Chủ trung tâm (`Dashboard`) — Desktop & Mobile
3. Danh sách Học viên (tìm kiếm, lọc, nhập danh sách)
4. Hồ sơ chi tiết Học viên
5. Quản lý Giáo viên
6. Quản lý Lớp học
7. Lịch học tuần (xem Ngày/Tuần, điều hướng ngày, thêm nhanh) — Desktop & Mobile
8. Ngăn kéo / Hộp thoại Tạo buổi học (4 bước: chọn lớp, chọn ngày, gợi ý giờ gần đây, lưu)
9. Điểm danh buổi học — Desktop & Mobile
10. Quản lý Học phí & Giao dịch thu tiền
11. Công nợ quá hạn — Desktop & Mobile
12. Chọn lọc, Xem trước Email & Xác nhận gửi nhắc học phí (2 bước)
13. Cài đặt nhắc phí (cài đặt nâng cao thu gọn mặc định)
14. Lịch sử nhắc phí (Email & eSMS Sandbox)
15. Quản lý Tài khoản & Mời người dùng (TEACHER / PARENT, gửi lại, đặt lại mật khẩu, khóa/mở khóa)
16. Báo cáo vận hành & tài chính
17. Cài đặt trung tâm
18. Cổng Giáo viên (`Teacher Portal`)
19. Cổng Phụ huynh (`Parent Portal`) — Desktop & Mobile

---

## Workflow Annotations & Acceptance Checklist

### Ràng buộc nghiệp vụ hiện hành & Mở rộng
- **Nhắc học phí (2 hành động):** (1) Chọn học viên đủ điều kiện & kiểm tra đồng ý nhận thông báo → (2) Xem trước nội dung Email (số tiền VNĐ, tháng học phí, hạn đóng, người nhận) & Xác nhận gửi. Kênh Email khả dụng; SMS chỉ hiển thị trạng thái **eSMS Sandbox** (không gửi thật); **không có Zalo**.
- **Tài khoản:** Chủ trung tâm mời và quản lý vai trò `TEACHER` và `PARENT`; học viên là hồ sơ dữ liệu; một phụ huynh có thể liên kết nhiều học viên.

---

## New Scheduling Requirements (Future Spring Boot / PostgreSQL / React Implementation)

> **Lưu ý kiến trúc:** Các tính năng dưới đây (lịch học lặp lại theo tuần, hủy từng buổi học riêng lẻ, và xếp buổi học bù liên kết) là **yêu cầu sản phẩm mới cho giai đoạn phát triển tiếp theo** trên nền tảng **Spring Boot / PostgreSQL / React** hiện có — **không phải** các tính năng đã vận hành sẵn trên hệ thống production.

### 1. Mô hình dữ liệu & Ràng buộc toàn vẹn (Data Model & Validation Intents)
- **`recurrence_pattern` (Mẫu lịch cố định theo lớp):**
  - Trường cốt lõi: `id`, `class_id`, `weekdays` (danh sách thứ trong tuần kèm `start_time`, `end_time` riêng cho từng ngày), `default_teacher_id`, `start_date`, `end_date`, `status` (`ACTIVE`, `PAUSED`), `created_by`, `updated_at`.
  - **Chỉnh sửa mẫu lịch:** Chỉ áp dụng **từ ngày hiệu lực trở đi (prospective only)** sau khi người dùng chọn phạm vi/ngày bắt đầu mới và xem trước danh sách buổi bị ảnh hưởng. Tuyệt đối **không sửa đổi hoặc xóa** các buổi học đã diễn ra / đã điểm danh trong quá khứ.
- **`session` (Buổi học được sinh ra / đơn lẻ):**
  - Trường cốt lõi: `id`, `class_id`, `pattern_id` (nullable đối với buổi tạo thủ công/học bù), `session_date`, `start_time`, `end_time`, `assigned_teacher_id`, `status` (`UPCOMING`, `ATTENDED`, `CANCELED`, `MAKEUP_PENDING`, `MAKEUP`), `canceled_reason` (không bắt buộc hoặc theo quy tắc hiện hành), `canceled_at`, `canceled_by`, `makeup_of_session_id` (FK duy nhất `UNIQUE` trỏ tới buổi gốc bị hủy).
  - **Sinh lịch lũy đẳng (Idempotent Generation):** Sinh các buổi sắp tới trong khoảng ngày giới hạn (`start_date`–`end_date`). Ràng buộc duy nhất tổ hợp (`class_id`, `session_date`, `start_time`, `pattern_id`) đảm bảo chạy lại tác vụ sinh lịch không tạo bản sao trùng lặp.
- **Hủy buổi học đơn lẻ (One-off Cancellation):**
  - Chỉ cho phép hủy **đúng 1 buổi học sắp tới chưa ghi nhận điểm danh**. Lớp học (`class`) vẫn giữ trạng thái hoạt động (`ACTIVE`).
  - Buổi đã hủy **không bị xóa khỏi cơ sở dữ liệu**; vẫn hiển thị trên lịch với nhãn `Đã hủy` và lý do hủy để giữ lịch sử minh bạch.
- **Buổi học bù liên kết (`makeup_of_session_id`):**
  - Gắn kết **duy nhất 1-1** với buổi gốc đã hủy (`CANCELED` / `MAKEUP_PENDING`). Khi lưu buổi học bù thành công, buổi gốc chuyển từ `Chờ xếp học bù` sang trạng thái đã có lịch bù kèm liên kết hai chiều (`Ngày cũ → Ngày mới`).
  - Các buổi hủy chưa có buổi bù hợp lệ xuất hiện trong danh sách **`Cần xếp học bù`**.
- **Kiểm tra xung đột lịch (Conflict Checks):**
  - Trước khi xác nhận sinh lịch lặp lại hoặc lưu buổi học bù, backend kiểm tra trùng khung giờ (`start_time < existing.end_time AND end_time > existing.start_time`) theo `assigned_teacher_id` và `class_id` trong cùng ngày (bỏ qua các buổi `CANCELED`). **Chặn lưu** khi phát hiện xung đột đã xác nhận.
- **Phân quyền, Nhật ký & Toàn vẹn tài chính:**
  - Chỉ `OWNER` (Quản lý trung tâm) được cấu hình lịch lặp lại, hủy buổi và xếp học bù. `TEACHER` và `PARENT` chỉ xem các buổi được phân quyền (bao gồm thay đổi `Đã hủy` / `Học bù` kèm ngày gốc và ngày mới); không giả định gửi tin nhắn tự động.
  - Mọi thao tác chỉnh sửa lịch lặp lại, hủy buổi, tạo học bù đều ghi **Audit Log** (`actor_id`, `action`, `reason`, `before_snapshot`, `after_snapshot`, `created_at`).
  - **Lịch sử điểm danh và sổ học phí (Tuition/Attendance) tuyệt đối không tự động thay đổi âm thầm** khi hủy buổi hoặc đổi lịch cố định.

### 2. Đặc tả Thành phần Lịch (Calendar Component Specification)
- **Lưới tuần Desktop (`1440px`, `1280px`, `1024px`):** Toàn bộ 7 cột (`T2` – `CN`) hiển thị đầy đủ ở `1280px` và `1440px` không bị cắt cột Chủ nhật (sidebar co giãn `lg:w-56 xl:w-60`, cột ca `54px`, 7 cột `minmax(0,1fr)` có `min-w-0` và `break-words`). Lưới chia theo **ca học** (`Sáng`, `Chiều`, `Ca 1`, `Ca 2`), không vẽ vạch tỷ lệ giờ giả nếu không dùng thang pixel theo phút; các buổi trùng ca xếp chồng dọc rõ ràng.
- **Dưới `1024px` (`768px`, `390px`, `375px`, `320px`):** Mặc định hiển thị danh sách lịch theo ngày (**Day Agenda**) kèm dải chọn thứ (`T2`–`CN`), nút chạm tối thiểu `44x44px`, không cuộn ngang thân trang.
- **Tính toán lịch định kỳ & Xung đột:** Đếm chính xác số buổi theo ngày thực tế trong khoảng chọn (ví dụ Thứ 2 & Thứ 4 từ `04/01` đến `31/03/2027` gồm đủ `26` buổi; nếu `1` buổi trùng lịch và `0` buổi đã tồn tại thì hiển thị `25` buổi hợp lệ sẽ tạo mới và `1` buổi trùng lịch). Hỗ trợ giờ mặc định chung kèm tùy chọn mở rộng giờ riêng cho từng thứ; luôn hiển thị rõ buổi trùng lịch để chủ trung tâm xử lý hoặc xác nhận bỏ qua tường minh.
- **Quyền riêng tư lý do hủy buổi:** Mẫu dữ liệu chỉ dùng lý do trung tính (ví dụ `Giáo viên có việc đột xuất`), tuyệt đối không dùng chi tiết y tế/nhạy cảm. Ghi chú nội bộ của quản trị viên mặc định **không hiển thị** trên Cổng Phụ huynh; phụ huynh và giáo viên chỉ thấy trạng thái (`Đã hủy` / `Học bù`), ngày gốc/ngày mới và thông báo chung.
- **5 Trạng thái ngữ nghĩa (luôn có biểu tượng + nhãn văn bản, không chỉ dùng màu):**
  1. `Sắp diễn ra`: Nền `surface-lowest`, viền `outline` (hoặc `primary` cho ca đang diễn ra), biểu tượng `schedule`.
  2. `Đã điểm danh`: Nhãn `bg-success-soft text-on-success-soft`, biểu tượng `check_circle`.
  3. `Đã hủy`: Nhãn `bg-error-soft text-on-error-soft`, biểu tượng `cancel`, tiêu đề/giờ gạch ngang (`line-through`).
  4. `Chờ xếp học bù`: Nhãn `bg-warning-soft text-on-warning-soft`, biểu tượng `pending_actions`, kèm nút `Xếp học bù`.
  5. `Học bù`: Nhãn `bg-primary-soft text-on-primary-soft`, biểu tượng `event_repeat`, hiển thị liên kết `Bù DD/MM`.
- **Trạng thái Rỗng / Tải / Lỗi & Bàn phím:** Vùng focus `focus-visible:ring-2 focus-visible:ring-primary`; ngăn kéo/hộp thoại dùng `role="dialog" aria-modal="true"`, chân hộp thoại cố định rõ ràng không bị menu che khuất; trạng thái rỗng nêu rõ hướng dẫn thao tác tiếp theo.

### Danh sách kiểm tra Responsive & Accessibility (Handoff Checklist)
- [x] **Độ rộng kiểm thử (`1440`, `1280`, `1024`, `768`, `390`, `375`, `320px`):** Không cuộn ngang toàn trang (`documentElement.scrollWidth <= innerWidth`). Tại `1024px` (`< lg`), sidebar thu gọn vào ngăn kéo có nhãn (`#mobile-drawer`) và bảng dữ liệu cuộn trong khung chứa (`overflow-x-auto`). Tại `320px`, thẻ biểu mẫu, nhãn trạng thái, ngày (`DD/MM/YYYY`), tiền tệ (`tabular-nums`) và nút chân trang co giãn an toàn, không tràn viền.
- [x] **Đồng nhất điều hướng Chủ trung tâm (OWNER):** Toàn bộ màn hình desktop OWNER kế thừa nguyên vẹn sidebar 4 nhóm từ `DashboardDesktop.html` (bao gồm *Tài khoản* và *Cài đặt trung tâm*), cùng kích thước chữ, khoảng đệm và trạng thái `aria-current="page"`.
- [x] **Combobox tìm kiếm lớp/học viên:** Thay thế `<select>` mặc định bằng combobox có ô tìm kiếm, ngữ cảnh giáo viên/lớp, trạng thái đã chọn, trạng thái rỗng, bọc dòng tên tiếng Việt dài (`break-words`) và không che khuất chân hộp thoại.
- [x] **Ràng buộc dữ liệu tổng hợp & nghiệp vụ thực tế:** Chỉ dùng email tên miền `example.com` và số liệu giả lập; không hiển thị giá trị mật khẩu thật; loại bỏ thông tin chuyển khoản/tài khoản ngân hàng tự bịa và lời hứa biên lai tự động khỏi Cổng Phụ huynh và Cài đặt trung tâm.
- [x] **Khả năng tiếp cận (WCAG AA):** Vùng chạm di động tối thiểu `44x44px`, độ tương phản chữ `>= 4.5:1`, vòng focus bàn phím rõ ràng, trạng thái luôn đi kèm nhãn văn bản.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
