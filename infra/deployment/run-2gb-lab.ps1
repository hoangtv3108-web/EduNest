param(
    [ValidateRange(0, 1800)] [int] $SoakSeconds = 1800,
    [ValidateRange(1024, 65535)] [int] $Port = 18443,
    [string] $EvidenceDirectory = 'evidence/phase7a1-low-memory'
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$tag = [guid]::NewGuid().ToString('N').Substring(0, 8)
$project = "edunest-phase7a1-$tag"
$env:PILOT_CGROUP = "/edunest-phase7a1-$tag"
$env:PILOT_BACKEND_IMAGE = 'edunest-backend:pilot-2gb-local'
$env:PILOT_FRONTEND_IMAGE = 'edunest-frontend:pilot-2gb-local'
$env:PILOT_PORT = "$Port"
$env:APP_DOMAIN = "app.phase6.localhost:${Port}"
$env:AUTH_DOMAIN = "auth.phase6.localhost:${Port}"
$env:ACME_EMAIL = 'fixture@example.invalid'
$env:POSTGRES_ADMIN_USER = 'edunest'
$env:KEYCLOAK_ADMIN_USER = 'pilot-fixture-admin'
$env:SMTP_HOST = '127.0.0.1'
$env:SMTP_PORT = '9'
$env:SMTP_USER = 'fixture'
$env:SMTP_FROM = 'fixture@example.invalid'
$env:KEYCLOAK_SMTP_HOST = '127.0.0.1'
$env:KEYCLOAK_SMTP_PORT = '9'
foreach ($name in @('POSTGRES_ADMIN_PASSWORD','DB_PASSWORD','FLYWAY_PASSWORD','KEYCLOAK_DB_PASSWORD',
                    'KEYCLOAK_ADMIN_PASSWORD','KEYCLOAK_CLIENT_SECRET','SMTP_PASSWORD','KEYCLOAK_SMTP_PASSWORD')) {
    [Environment]::SetEnvironmentVariable($name, [guid]::NewGuid().ToString('N'), 'Process')
}
foreach ($name in @('SMS_TWILIO_ACCOUNT_SID','SMS_TWILIO_API_KEY','SMS_TWILIO_API_SECRET','SMS_BRANDNAME')) {
    [Environment]::SetEnvironmentVariable($name, 'unused-fixture', 'Process')
}
$compose = @('compose','--env-file','.env.example','-p',$project,'-f','docker-compose.prod.yml',
             '-f','infra/performance/compose.loopback.yml','-f','infra/deployment/compose.2gb.yml',
             '-f','infra/deployment/compose.2gb-lab.yml')
$out = (New-Item -Force -ItemType Directory $EvidenceDirectory).FullName
$env:PHASE6_CA_FILE = Join-Path $env:TEMP "$project.crt"
$env:PILOT_PROJECT = $project
$env:PILOT_SOAK_SECONDS = "$SoakSeconds"
$group = "/sys/fs/cgroup$env:PILOT_CGROUP"
$groupCreated = $false
$sampler = $null
try {
    # Docker Desktop's cgroupfs driver creates container cgroups under this parent.
    wsl -d docker-desktop -u root -- sh -c "mkdir '$group'"
    $groupCreated = $true
    wsl -d docker-desktop -u root -- sh -c "echo '+cpu +memory' > '$group/cgroup.subtree_control' && echo 1677721600 > '$group/memory.max' && echo 0 > '$group/memory.swap.max' && echo '200000 100000' > '$group/cpu.max'"
    wsl -d docker-desktop -u root -- sh -c "cat '$group/memory.max' '$group/memory.swap.max' '$group/cpu.max'; head -5 /proc/meminfo"
    docker @compose config --quiet
    docker @compose config --images
    $sampler = Start-Job -ArgumentList $group,(Join-Path $out 'resources.tsv') -ScriptBlock {
        param($group, $file)
        "utc`tscope`tmemory_bytes`tpeak_bytes`tcpu_usec`tswap_bytes`toom_kills" | Set-Content $file
        $sample = @'
g="$1"
for d in "$g" "$g"/*; do
    [ -r "$d/memory.current" ] || continue
    printf '%s\t%s' "$(date -u +%FT%TZ)" "${d##*/}"
    printf '\t%s' "$(cat "$d/memory.current")" "$(cat "$d/memory.peak")" "$(awk '/^usage_usec /{print $2}' "$d/cpu.stat")" "$(cat "$d/memory.swap.current")" "$(awk '/^oom_kill /{print $2}' "$d/memory.events")"
    printf '\n'
done
exit 0
'@
        while ($true) {
            ($sample -replace "`r",'') + "`n" | wsl -d docker-desktop -u root -- sh -s -- $group | Add-Content $file
            Start-Sleep -Seconds 2
        }
    }
    $startup = [Diagnostics.Stopwatch]::StartNew()
    docker @compose up -d --pull never --no-build db keycloak backend frontend caddy
    $deadline = [datetime]::UtcNow.AddMinutes(4)
    do {
        $PSNativeCommandUseErrorActionPreference = $false
        $ready = curl.exe --noproxy '*' -k -s --max-time 3 -o NUL -w '%{http_code}' "https://$env:APP_DOMAIN/api/hoc-vien?page=0" 2>$null
        $PSNativeCommandUseErrorActionPreference = $true
        if ($ready -eq '401') { break }
        Start-Sleep 3
    } while ([datetime]::UtcNow -lt $deadline)
    if ($ready -ne '401') { throw 'Backend did not become ready' }
    "backend_ready_seconds=$($startup.Elapsed.TotalSeconds)"
    $caddy = docker @compose ps -q caddy
    $env:PHASE6_KEYCLOAK_CONTAINER = docker @compose ps -q keycloak
    $env:PHASE7A_DB_CONTAINER = docker @compose ps -q db
    docker cp "${caddy}:/data/caddy/pki/authorities/local/root.crt" $env:PHASE6_CA_FILE
    docker @compose ps -q | ForEach-Object { docker inspect $_ --format '{{.Id}} {{.Name}} {{.Image}} {{.HostConfig.Memory}} {{.HostConfig.CgroupParent}}' }
    wsl -d docker-desktop -u root -- sh -c "cat '$group/memory.peak' '$group/memory.events'"
    "idle_start_utc=$([datetime]::UtcNow.ToString('o'))"
    Start-Sleep 15
    "idle_end_utc=$([datetime]::UtcNow.ToString('o'))"
    node infra/deployment/pilot-workload.cjs
    & "$PSScriptRoot/verify-pilot-restore.ps1" -Project $project | Set-Content (Join-Path $out 'restore.log')
    $failures = docker @compose --profile backup ps -aq | ForEach-Object {
        docker inspect $_ --format '{{.State.OOMKilled}} {{.RestartCount}} {{.State.ExitCode}}'
    } | Where-Object { $_ -ne 'false 0 0' }
    $oom = wsl -d docker-desktop -u root -- sh -c "grep '^oom_kill 0$' '$group/memory.events'"
    if ($failures -or !$oom) { throw 'An application container restarted, exited with an error or hit the RAM limit' }
} finally {
    $PSNativeCommandUseErrorActionPreference = $false
    if ($sampler) {
        Stop-Job $sampler -ErrorAction Continue
        Receive-Job $sampler -ErrorAction Continue
        Remove-Job $sampler -ErrorAction Continue
    }
    docker @compose --profile backup ps -aq | ForEach-Object { docker inspect $_ --format '{{.Name}} oom={{.State.OOMKilled}} restarts={{.RestartCount}} status={{.State.Status}}' }
    if ($groupCreated) {
        wsl -d docker-desktop -u root -- sh -c "cat '$group/memory.peak' '$group/memory.events' '$group/memory.pressure' '$group/cpu.stat' '$group/io.stat'; grep -E 'MemAvailable|SwapTotal|SwapFree' /proc/meminfo"
    }
    docker @compose --profile backup down --volumes --remove-orphans
    if ($groupCreated) { wsl -d docker-desktop -u root -- rmdir $group }
    if (Test-Path -LiteralPath $env:PHASE6_CA_FILE) { Remove-Item -LiteralPath $env:PHASE6_CA_FILE }
}
