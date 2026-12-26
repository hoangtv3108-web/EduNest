# EduNest Phase 8 RC1 — cập nhật Private Pilot và rollback

Chỉ dùng runbook sau khi chủ dự án duyệt đúng manifest và cửa sổ bảo trì. RC1 frontend dùng `https://auth.edunest.test`. Môi trường cho hai chủ trung tâm cần hostname thật, ingress đã duyệt và một frontend được build đúng issuer. Không thực thi runbook trong lượt chuẩn bị gói local.

## Trước khi đổi phiên bản

1. Giữ hai image CMP436 cũ, ba image tái sử dụng, file `.env.production`, thư mục Compose và cấu hình Caddy hiện có. Bảo vệ file cấu hình và khóa theo quy trình vận hành hiện hành.
2. Xác nhận dung lượng EBS còn đủ chỗ cho image mới, snapshot và log. Đặt Caddy vào chế độ bảo trì nội bộ đã thử trước, dừng các nguồn ghi, bao gồm API ghi và worker. Chụp backup mới của cả DB ứng dụng và Keycloak, roles, Flyway và cấu hình. Chuyển gói mã hóa ra ngoài EC2 và kiểm SHA-256, giải mã và restore thử ở đích tách biệt. Xác nhận phiên bản nguồn V12 và ghi lại số liệu đối soát. [Quy trình đã diễn tập](PHASE_8A_AWS_BACKUP_RECOVERY_REPORT.md)
3. Giải nén gói trong một thư mục riêng. Chạy `sha256sum -c SHA256SUMS` tại thư mục đó. Kiểm đúng Git revision và AMD64 theo `release-candidate-manifest.json`. Kiểm checksum release và các phát hiện scan trước khi nạp hai tar. Giữ nguyên tag CMP436.

## Áp dụng sau phê duyệt

Chạy trong thư mục release đã giải nén trên EC2. Biến `RELEASE_DIR` là đường dẫn tuyệt đối của thư mục đó.

```bash
set -euo pipefail
RELEASE_DIR="$PWD"
sha256sum -c SHA256SUMS
sudo -n docker load -i edunest-backend-phase8-rc1-amd64.tar
sudo -n docker load -i edunest-frontend-phase8-rc1-amd64.tar
python3 - "$RELEASE_DIR/release-candidate-manifest.json" <<'PY'
import json, subprocess, sys
for entry in json.load(open(sys.argv[1]))['images']:
    output = subprocess.check_output(['sudo','-n','docker','image','inspect','--format','{{.Id}} {{.Os}}/{{.Architecture}}',entry['ref']], text=True).strip()
    if output != entry['docker_image_id'] + ' linux/amd64':
        raise SystemExit('Image ID or platform mismatch for ' + entry['ref'])
PY
cd /home/ubuntu/edunest
dc() {
  sudo -n docker compose --env-file .env.production -p edunest \
    -f docker-compose.prod.yml -f infra/deployment/compose.2gb.yml \
    -f infra/deployment/compose.2gb-production.yml -f infra/deployment/compose.aws-demo.yml "$@"
}
rc() { dc -f "$RELEASE_DIR/compose.phase8-rc1.yml" "$@"; }
rc config --quiet
rc config --images
rc up -d --no-deps --no-build --pull never backend
```

Xác nhận backend sẵn sàng, Flyway có bản V13 thành công, giữ 16 bảng FORCE RLS, các FK vẫn validate và bốn FK tới học viên dùng `NO ACTION`. Kiểm tenant, lớp, học phí và điểm danh với số liệu trước cập nhật. Dùng phiên quản trị chỉ đọc theo runbook vận hành, giữ thông tin xác thực ngoài log. Khi backend đạt, chạy `rc up -d --no-deps --no-build --pull never frontend`. Với mọi lệnh vận hành RC1, giữ overlay cuối cùng. `aws-demo.sh deploy` hiện xác minh image CMP436 cũ nên không dùng để cập nhật RC1.

## Smoke test và tiêu chí dừng

- Kiểm 5/5 container, DB healthy, Keycloak readiness, OIDC discovery đúng issuer và PKCE, giới hạn loopback SSH tunnel, TLS tin cậy, `/actuator/health` không đi qua frontend, và API chưa xác thực trả 401. SMS và email thật vẫn tắt.
- Dùng hồ sơ tổng hợp để kiểm danh sách, tạo/đọc/sửa, lưu trữ/khôi phục, Import Excel và biên nhận. Kiểm người dùng sai vai trò nhận 403, tenant khác không đọc được hồ sơ, hóa đơn và điểm danh giữ nguyên. Đọc lại dữ liệu sau refresh. Kiểm Audit và giữ log không có token.
- Giữ chế độ bảo trì nếu sai digest, Flyway lỗi, readiness hoặc OIDC lỗi, có OOM/restart, trạng thái FK/RLS sai, số liệu đối soát lệch hoặc vi phạm phân quyền. Chỉ mở lại thao tác ghi khi người duyệt xác nhận.

## Rollback

1. Giữ ngừng ghi, lập backup mã hóa hiện trạng và đối soát dữ liệu phát sinh kể từ backup trước cập nhật.
2. Chỉ khi đã kiểm image cũ trên schema V13 trong lab, bao gồm khả năng thấy hồ sơ lưu trữ và an toàn lịch sử, mới bỏ overlay RC1 và phục hồi backend/frontend CMP436 bằng `dc up -d --no-deps --no-build --pull never backend frontend`. Smoke lại trước khi mở ghi. Rollback image giữ nguyên V13.
3. Nếu chưa chứng minh tương thích, phục hồi V12 từ backup đã thử vào một PostgreSQL khác trong thời gian bảo trì được duyệt. Lập kế hoạch đối soát và giữ các giao dịch, hồ sơ và identity phát sinh trước khi chuyển kết nối. Giữ nguyên volume hiện tại để có thể quay lại. Chỉ khi đạt tiêu chí backup, đối soát và nghiệm thu mới chuyển traffic.
