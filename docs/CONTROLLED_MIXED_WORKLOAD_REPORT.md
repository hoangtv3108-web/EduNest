# Benchmark kiểm soát Phase 7D

| Kịch bản | Kết quả làm mốc | Sau remediation |
| --- | --- | --- |
| Read 10 VU 30 phút | 35.983 request, 0 lỗi, p95 95,53 ms | NOT VERIFIED trên bộ image mới |
| Mixed 10 VU 30 phút | 34.419 HTTP, 0 lỗi, p95 655,77 ms, cửa sổ xấu nhất 1.528,35 ms, 6/15 vượt ngưỡng | NOT VERIFIED. Chưa có hai lượt controlled |
| Excel 250 và worker trong tải | Excel, retry receipt đạt. Worker chỉ kiểm riêng bằng test transport | NOT VERIFIED đồng thời trong mixed |
| Backup và restore | PASS 17 giây ở 7D trước | Đối chiếu riêng snapshot sau upgrade. [Log](../evidence/phase7d-pre-cloud/remediation/backup-after-and-restore.log) |

Hai lượt mixed chỉ đủ điều kiện sau khi thống nhất image và quét chính xác digest. Giữ 2.048 MiB, 2 vCPU, q35/WHPX/host và hai tenant gốc. Dừng chính xác các công việc build, regression, scan của dự án trên Windows trước benchmark. Không dừng công việc cá nhân hay cơ chế bảo mật. Đồng bộ giờ host/guest, ghi Windows CPU/disk/paging/QEMU và guest pressure, RAM, CPU, swap, I/O. Dùng 120 giây warm-up và 15 cửa sổ 120 giây. Với từng lượt giữ cả log thành công và thất bại. PASS khi Student List p95 ≤ 500 ms mỗi cửa sổ, 0 lỗi, 0 OOM/restart và đối soát giao dịch đạt.

```powershell
$evidenceRoot = 'evidence/phase7d-pre-cloud/remediation'
$key = 'C:/path/to/authorized-lab-key'
pwsh -NoProfile -File infra/deployment/run-full-vm.ps1 -KeyFile $key -EvidenceDirectory "$evidenceRoot/read" -Capture vm-evidence-7d-controlled-read -Controlled read
pwsh -NoProfile -File infra/deployment/run-full-vm.ps1 -KeyFile $key -EvidenceDirectory "$evidenceRoot/mixed-1" -Capture vm-evidence-7d-controlled-mixed-1 -Controlled mixed
pwsh -NoProfile -File infra/deployment/run-full-vm.ps1 -KeyFile $key -EvidenceDirectory "$evidenceRoot/mixed-2" -Capture vm-evidence-7d-controlled-mixed-2 -Controlled mixed
```

Dùng capture khác nhau cho từng lượt để giữ lịch sử và kỳ học phí riêng. Runner chỉ nhận đúng UUID hai tenant gốc và dataset hiện có. Hành trình C/D cần quy trình an toàn riêng để worker chỉ có test transport, theo dõi retry/quota/UNKNOWN và xác minh snapshot trong lúc tải. [Điều tra hiệu năng](PERFORMANCE_ROOT_CAUSE_REPORT.md)
