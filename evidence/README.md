# Bằng chứng pilot


| Mã | Ngày | Vai trò người trả lời | Tệp | Đã xin phép ghi âm |
|----|------|-----------------------|-----|--------------------|
| PV01 | dd/mm/2026 | (quản lý / giáo viên / phụ huynh) | [phong-van/PV01.m4a](phong-van/PV01.m4a) | Có / Không |
| PV02 | | | | |
| PV03 | | | | |
| PV04 | | | | |
| PV05 | | | | |

## Ghi chép từng buổi (đã ẩn danh)
- PV01: [phong-van/PV01.md](phong-van/PV01.md)

## Đồng ý của chủ pilot
Ảnh tin nhắn hoặc email đã ẩn danh: thư mục [dong-y-pilot/](dong-y-pilot/). Ngày đồng ý: dd/mm/2026.

## Số liệu "trước" (chỉ số 1 và 2)
Nhật ký bấm giờ và số liệu đo ban đầu: thư mục [do-truoc/](do-truoc/).

BƯỚC 1: KIỂM TRA MÔI TRƯỜNG CÀI ĐẶT
![alt text](image.png)
KIỂM TRA CẤU HÌNH DOCKER COMPOSE PROD
docker compose -f docker-compose.yml -f docker-compose.prod.yml config
BUILD THỬ DOCKER IMAGE ĐỘC LẬP
  ![alt text](image-1.png)
CHẠY TOÀN BỘ BẰNG DOCKER COMPOSE
  ![alt text](image-2.png)
PUSH LÊN GITHUB VÀ LẤY LINK CI XANH
    