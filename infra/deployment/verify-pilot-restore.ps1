param([Parameter(Mandatory)] [ValidatePattern('^edunest-phase7a1-[a-f0-9]{8}$')] [string] $Project)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$volume = "${Project}_pilot_backups"
$name = "$Project-restore"
if ((docker volume inspect $volume --format '{{index .Labels "com.docker.compose.project"}}') -ne $Project) {
    throw 'Expected the isolated pilot backup volume'
}
$verify = @'
set -eu
set -- /backup-input/set-*
test "$#" -eq 1
cd "$1"
sha256sum --check SHA256SUMS
du -k app.dump keycloak.dump roles.sql
psql -Xw -U pilot_restore -d postgres -v ON_ERROR_STOP=1 -f roles.sql >/dev/null
pg_restore --exit-on-error --create -U pilot_restore -d postgres app.dump
pg_restore --exit-on-error --create -U pilot_restore -d postgres keycloak.dump
actual=$(psql -XwAt -U pilot_restore -d edunest <<'SQL'
SELECT count(*) FROM tenant;
SELECT count(*) FROM hoc_vien;
SELECT count(*) FROM flyway_schema_history WHERE success;
SELECT count(*) FROM pg_class WHERE relforcerowsecurity;
SELECT count(*) FROM sms_reminder_event;
SELECT count(*) FROM pg_roles WHERE rolname='edunest_app' AND NOT rolsuper AND NOT rolbypassrls;
SELECT count(*) FROM hoa_don_hoc_phi WHERE trang_thai='DA_THANH_TOAN' AND so_tien=150000;
SELECT count(*) FROM diem_danh WHERE trang_thai='CO_MAT';
SELECT count(*) FROM nhat_ky_kiem_toan WHERE hanh_dong='XAC_NHAN_NOP_HOC_PHI';
SELECT id AS fixture_tenant FROM tenant ORDER BY id LIMIT 1 \gset
SET ROLE edunest_app;
SELECT count(*) FROM hoc_vien;
SELECT set_config('app.tenant_id', :'fixture_tenant', false) \g /dev/null
SELECT count(*) FROM hoc_vien;
SQL
)
expected=$(printf '2\n200\n9\n16\n0\n1\n1\n1\n1\nSET\n0\n100')
test "$actual" = "$expected"
test "$(psql -XwAt -U pilot_restore -d keycloak -c "SELECT count(*) FROM user_entity WHERE email LIKE 'pilot-%@example.invalid' AND email_verified")" = 2
printf '%s\n' 'PASS: two databases, 2 tenants, 200 students, 9 migrations, 16 FORCE RLS tables, zero outbox rows' 'PASS: restored attendance, settled invoice and its audit event' 'PASS: runtime role lacks bypass, sees 0 without scope and 100 within one tenant; two verified identities'
exit 0
'@
docker run -d --pull never --name $name --network none --memory 224m --memory-swap 224m --cpus 2 `
    -e POSTGRES_USER=pilot_restore -e POSTGRES_HOST_AUTH_METHOD=trust `
    --mount "type=volume,src=$volume,dst=/backup-input,readonly" postgres:18
try {
    $ready = $false
    $PSNativeCommandUseErrorActionPreference = $false
    for ($i = 0; $i -lt 30; $i++) {
        docker exec $name pg_isready -h 127.0.0.1 -U pilot_restore -d postgres | Out-Null
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        Start-Sleep 1
    }
    $PSNativeCommandUseErrorActionPreference = $true
    if (!$ready) { throw 'Restore PostgreSQL not ready' }
    $watch = [Diagnostics.Stopwatch]::StartNew()
    ($verify -replace "`r",'') + "`n" | docker exec -i $name sh -s
    "restore_and_checks_seconds=$($watch.Elapsed.TotalSeconds)"
    "restore_peak_bytes=$(docker exec $name cat /sys/fs/cgroup/memory.peak)"
} finally {
    docker rm -f -v $name
}
