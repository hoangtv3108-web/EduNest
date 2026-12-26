[CmdletBinding()]
param([switch]$Remote)

. "$PSScriptRoot/EduNest.Common.ps1"
$status = & curl.exe -sS --max-time 12 -o NUL -w '%{http_code}' 'https://edunest-app.duckdns.org/login'
if ($LASTEXITCODE -ne 0 -or $status -ne '200') { throw "Public EduNest HTTPS check failed (HTTP $status)." }
Write-Output 'PASS: public EduNest HTTPS 200'
if ($Remote) {
    . "$PSScriptRoot/EduNest.Ssm.ps1"
    $connection = $script:EduNestSsmOptions
    $check = @'
set -euo pipefail
cd ~/edunest
date -u '+%Y-%m-%d %H:%M:%S UTC'
sudo -n docker ps --filter label=com.docker.compose.project=edunest --format '{{.Names}} {{.Status}}'
mapfile -t ids < <(sudo -n docker ps -aq --filter label=com.docker.compose.project=edunest)
test "${#ids[@]}" -eq 5
sudo -n docker inspect --format '{{.Name}} status={{.State.Status}} oom={{.State.OOMKilled}} restarts={{.RestartCount}}' "${ids[@]}"
test "$(sudo -n docker inspect --format '{{.State.Health.Status}}' edunest-db-1)" = healthy
sudo -n docker exec edunest-keycloak-1 bash -ec '
    exec 3<>/dev/tcp/127.0.0.1/9000
    printf "GET /health/ready HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n" >&3
    IFS= read -rt 3 status <&3
    [[ "$status" == HTTP/*" 200 "* ]]
    grep -Eq "\"status\"[[:space:]]*:[[:space:]]*\"UP\"" <&3
'
echo 'PASS: PostgreSQL healthy and Keycloak readiness UP'
sudo -n docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' edunest-backend-1 | python3 -c '
import sys
env = dict(line.rstrip("\n").split("=", 1) for line in sys.stdin if "=" in line)
keys = ("NOTIFICATION_ENABLED", "NOTIFICATION_SCHEDULER_ENABLED", "SMS_ENABLED", "EMAIL_FALLBACK_ENABLED")
if any(env.get(key, "").lower() != "false" for key in keys):
    raise SystemExit("FAIL: one or more outbound notification flags are not disabled")
print("PASS: outbound notification, scheduler, SMS and email fallback disabled")
'
printf '\n== EC2 resources ==\n'
nproc
free -m
df -h /
lsblk -o TYPE,SIZE,MOUNTPOINTS
'@
    $encodedCheck = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($check.Replace("`r`n", "`n")))
    & (Get-Command ssh.exe -ErrorAction Stop).Source @connection $script:EduNestSsmTarget `
        "printf %s '$encodedCheck' | base64 -d | bash"
    if ($LASTEXITCODE -ne 0) { throw 'SSH over SSM status check failed.' }
}
