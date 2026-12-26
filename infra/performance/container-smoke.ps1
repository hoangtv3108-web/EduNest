$ErrorActionPreference = 'Stop'
$env:APP_DOMAIN = 'app.phase6.localhost:18443'
$env:AUTH_DOMAIN = 'auth.phase6.localhost:18443'
$env:ACME_EMAIL = 'fixture@example.invalid'
$env:POSTGRES_ADMIN_USER = 'edunest'
$env:KEYCLOAK_ADMIN_USER = 'phase6-fixture-admin'
$env:SMTP_HOST = '127.0.0.1'
$env:SMTP_PORT = '9'
$env:SMTP_USER = 'fixture'
$env:SMTP_PASSWORD = [guid]::NewGuid().ToString('N')
$env:SMTP_FROM = 'fixture@example.invalid'
foreach ($name in @('POSTGRES_ADMIN_PASSWORD', 'DB_PASSWORD', 'FLYWAY_PASSWORD',
                    'KEYCLOAK_DB_PASSWORD', 'KEYCLOAK_ADMIN_PASSWORD', 'KEYCLOAK_CLIENT_SECRET')) {
    [Environment]::SetEnvironmentVariable($name, [guid]::NewGuid().ToString('N'), 'Process')
}
foreach ($flag in @('NOTIFICATION_ENABLED', 'NOTIFICATION_SCHEDULER_ENABLED', 'SMS_ENABLED', 'EMAIL_FALLBACK_ENABLED')) {
    [Environment]::SetEnvironmentVariable($flag, 'false', 'Process')
}
foreach ($credential in @('SMS_TWILIO_ACCOUNT_SID', 'SMS_TWILIO_API_KEY', 'SMS_TWILIO_API_SECRET', 'SMS_BRANDNAME')) {
    [Environment]::SetEnvironmentVariable($credential, '', 'Process')
}

# Every Compose command is scoped to the isolated fixture project.
$project = 'edunest-phase6-run-' + [guid]::NewGuid().ToString('N').Substring(0, 8)
$compose = @('compose','--env-file','.env.example','-p',$project,'-f','docker-compose.prod.yml',
             '-f','infra/performance/compose.loopback.yml')
if ($env:PHASE7A_BENCHMARK -eq 'true') {
    $compose += @('-f','infra/deployment/compose.4gb.yml','-f','infra/deployment/compose.sizing-lab.yml')
}
$app = 'https://app.phase6.localhost:18443'
$issuer = 'https://auth.phase6.localhost:18443/realms/edunest'
function Wait-Http([string] $Url, [string] $Wanted) {
    $deadline = [datetime]::UtcNow.AddSeconds(240)
    while ([datetime]::UtcNow -lt $deadline) {
        $status = curl.exe --noproxy '*' -k -s --max-time 4 -o NUL -w '%{http_code}' $Url
        if ($status -eq $Wanted) {
            Write-Output "HTTP $status $Url"
            return
        }
        Start-Sleep -Seconds 4
    }
    throw "Timed out waiting for HTTP $Wanted at $Url"
}

$present = docker @compose ps --all --quiet
if ($LASTEXITCODE -ne 0 -or $present) { throw 'Expected a fresh Phase 6 Compose project' }
docker @compose config --quiet
if ($LASTEXITCODE -ne 0) { throw 'Compose validation failed' }
try {
    $startup = [Diagnostics.Stopwatch]::StartNew()
    docker @compose up -d --no-build db keycloak backend frontend caddy
    if ($LASTEXITCODE -ne 0) { throw 'Fixture startup failed' }
    Wait-Http "$issuer/.well-known/openid-configuration" '200'
    Wait-Http "$app/api/hoc-vien?page=0" '401'
    "startup_seconds=$($startup.Elapsed.TotalSeconds)"
    $caddy = docker @compose ps --quiet caddy
    $env:PHASE6_KEYCLOAK_CONTAINER = docker @compose ps --quiet keycloak
    $env:PHASE7A_DB_CONTAINER = docker @compose ps --quiet db
    $certificate = Join-Path (Resolve-Path 'backups/phase6-local') 'phase6-caddy-root.crt'
    docker cp "${caddy}:/data/caddy/pki/authorities/local/root.crt" $certificate
    if ($LASTEXITCODE -ne 0) { throw 'Fixture CA extraction failed' }
    $env:PHASE6_CA_FILE = $certificate
    node infra/performance/container-smoke.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Browser smoke failed' }
    if ($env:PHASE7A_BENCHMARK -eq 'true') {
        docker @compose exec -T db psql -XwAt -U edunest -d edunest -c "SELECT pg_database_size(current_database()), current_setting('shared_buffers'), current_setting('work_mem')"
        if ($LASTEXITCODE -ne 0) { throw 'Database sizing failed' }
        $ids = docker @compose ps --quiet
        docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' $ids
        foreach ($id in $ids) {
            docker inspect $id --format '{{.Name}} oom={{.State.OOMKilled}} restart_count={{.RestartCount}} memory_max={{.HostConfig.Memory}}'
            docker exec $id df -k / | Select-Object -Last 1
        }
        docker @compose stop backend keycloak
        docker @compose logs --no-color backend keycloak | Select-String 'Total: reserved=|Java Heap \(|Metaspace \(|Class \('
        return
    }

    $start = [Diagnostics.Stopwatch]::StartNew()
    docker @compose stop keycloak
    if ($LASTEXITCODE -ne 0) { throw 'Keycloak stop in fixture failed' }
    Wait-Http "$issuer/.well-known/openid-configuration" '502'
    $probe = curl.exe --noproxy '*' -k -s --max-time 8 -o NUL -w '%{http_code}' "${issuer}/.well-known/openid-configuration?state=phase6-fixture-log-marker"
    if ($probe -ne '502') { throw 'Expected upstream error for the URI-filter probe' }
    if (docker logs $caddy 2>&1 | Select-String -SimpleMatch 'phase6-fixture-log-marker' -Quiet) {
        throw 'Fixture query appeared in Caddy runtime log'
    }
    Write-Output 'PASS: Caddy removed fixture query from upstream error log'
    docker @compose start keycloak
    if ($LASTEXITCODE -ne 0) { throw 'Keycloak restart in fixture failed' }
    Wait-Http "$issuer/.well-known/openid-configuration" '200'
    "PASS: Keycloak outage and discovery recovery in $($start.Elapsed.TotalSeconds) seconds"

    docker @compose restart backend
    if ($LASTEXITCODE -ne 0) { throw 'Backend restart in fixture failed' }
    Wait-Http "$app/api/hoc-vien?page=0" '401'
    node infra/performance/container-smoke.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Browser smoke after service restarts failed' }
    $tenants = docker @compose exec -T db psql -XwAt -U edunest -d edunest -c 'SELECT count(*) FROM tenant'
    if ($LASTEXITCODE -ne 0 -or $tenants -ne '2') { throw 'PostgreSQL persistence check failed' }
    Write-Output 'PASS: two committed tenants after application restart'

    docker @compose ps
    $ids = docker @compose ps --quiet
    docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' $ids
    docker network inspect "${project}_default" --format 'network_internal={{.Internal}}'
    foreach ($id in $ids) {
        docker inspect $id --format '{{.Name}} restart={{.HostConfig.RestartPolicy.Name}} memory_max={{.HostConfig.Memory}} named_volumes={{range .Mounts}}{{if eq .Type "volume"}}{{.Name}} {{end}}{{end}}'
    }
} finally {
    docker @compose down
}
