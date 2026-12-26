# Vận hành VM EduNest-Pilot-2GB

VM hiện hữu chạy QEMU WHPX với 2.048 MiB và 2 vCPU, ổ QCOW2 riêng và SSH chuyển tiếp từ `127.0.0.1:2222`. Dùng console của VM để đối chiếu `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` với khóa host đã lưu. Chỉ đưa public key của lab vào `~/.ssh/authorized_keys`. Chọn `-i` trỏ đến private key ngoài repository và giữ kiểm tra host key. [Báo cáo hiện trạng](PHASE_7A2_REPORT.md)

```powershell
ssh -i <private-key-ngoai-repository> -o StrictHostKeyChecking=yes -p 2222 edunest@127.0.0.1
```

## Chuẩn bị guest

Sau khi có phiên SSH, kiểm tra `hostnamectl`, `uname -a`, `nproc`, `free -m`, `swapon --show`, `df -h /`, `lsblk`, `ip -br address`, `timedatectl`, `systemctl --failed`, `systemctl is-active ssh` và kết nối ra nguồn gói chính thức. Lưu snapshot chỉ đọc trước khi cài hoặc chạy Docker. Lượt đo đầu tiên giữ nguyên swap hiện tại của guest.

Kiểm tra `/var/run/reboot-required` sau cập nhật. Docker qua SSH đã đạt với Engine 29.10.1 và Compose v5.8.1. Nếu Keycloak thoát 127 với `CPU does not support x86-64-v2`, tắt guest an toàn, mở lại chính VM và disk bằng QEMU WHPX với `-cpu host`. Giữ 2.048 MiB, 2 vCPU và cổng SSH loopback. Sau đó ghi CPU flags trong guest, chạy lại cold startup và kiểm tra OIDC discovery qua TLS. [QEMU WHPX](https://www.qemu.org/docs/master/system/whpx.html) · [Bằng chứng chẩn đoán](../evidence/phase7a2-full-vm/final-execution/startup-cpu-compatibility.txt)

Nếu Docker hoặc bản vá chưa sẵn sàng, chủ dự án thực hiện đúng bước có `sudo` trong phiên SSH tương tác. Dùng kho chính thức Ubuntu 24.04 và các gói `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` từ Docker khi cấu hình kho đã được xác minh. Đo Ubuntu trước cài đặt, sau cài đặt, Docker idle rồi app idle. Tách tài khoản và quyền thực thi Docker. Việc cấp group Docker tương đương trao quyền root và cần phê duyệt riêng. [Docker Engine Ubuntu](https://docs.docker.com/engine/install/ubuntu/)

## Mở và kiểm tra ứng dụng

Xác minh SHA-256 của bundle trước khi SCP và tại guest. Chỉ chuyển image, Compose, Caddyfile, theme, realm, script init và backup cần cho lab. Tạo secrets ngẫu nhiên trong guest với quyền đọc hạn chế. Dùng project fixture riêng và overlay VM. Cấu hình lại biến image nếu bundle dùng tag mới. Chỉ Caddy lắng nghe cổng loopback của guest. Mở tunnel từ Windows với forward cổng `18443` tới loopback của VM. Dùng public CA lab để xác thực TLS và kiểm tra OIDC issuer tương ứng với `auth.phase6.localhost:18443`.

```powershell
ssh -N -L 127.0.0.1:18443:127.0.0.1:18443 -o StrictHostKeyChecking=yes -p 2222 edunest@127.0.0.1
```

Chạy browser và load generator trên Windows. Giữ dữ liệu tổng hợp, SMS/SMTP thật tắt và backup offline. Lưu các mẫu collector theo từng mốc, giữ token, cookie và secrets ngoài evidence. [Lệnh Compose và collector](FULL_VM_2GB_BENCHMARK.md)

Runner `infra/deployment/run-full-vm.ps1` kiểm tra image Keycloak chạy được trên CPU guest, tạo SSH tunnel, thu số đo và chạy fixture đa vai trò trên project riêng `edunest-phase7a2-vm`. Truyền `-KeyFile` từ ngoài repository và dùng `-EvidenceDirectory` mới cho mỗi lượt. Runner dùng dữ liệu fixture mới, vì vậy cần bắt đầu với database lab chưa có fixture benchmark. `verify-full-vm-restore.sh` chạy riêng trên guest sau khi benchmark đã tạo snapshot có queue.
