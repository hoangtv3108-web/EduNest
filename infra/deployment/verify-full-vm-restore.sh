#!/bin/sh
# Only consumes labelled fixture volumes on the isolated pilot guest.
set -eu
umask 077
profile=${1:-phase7a2}
case "$profile" in
    phase7a2) backup_volume=edunest-phase7a2-vm_pilot_backups;;
    phase7d) backup_volume=edunest-phase7d-mixed-backups;;
    remediation) backup_volume=edunest-phase7d-remediated-backup;;
    *) echo 'Unsupported restore fixture' >&2; exit 2;;
esac
test "$(docker volume inspect "$backup_volume" --format '{{index .Labels "com.docker.compose.project"}}')" = edunest-phase7a2-vm
name="edunest-phase7a2-verify-$$"
clock=$(date +%s)
docker run -d --pull never --name "$name" --network none --memory 224m --memory-swap 224m \
    -e POSTGRES_USER=pilot_restore -e POSTGRES_HOST_AUTH_METHOD=trust \
    --mount "type=volume,src=$backup_volume,dst=/input,readonly" postgres:18 >/dev/null
trap 'docker rm -f -v "$name" >/dev/null' EXIT
i=0
until docker exec "$name" pg_isready -h 127.0.0.1 -U pilot_restore -d postgres >/dev/null 2>&1; do
    i=$((i+1)); test "$i" -lt 40; sleep 2
done
docker exec -i "$name" sh -s -- "$profile" <<'RESTORE'
set -eu
profile=$1
set -- /input/set-*
test "$#" -eq 1
cd "$1"
sha256sum --check SHA256SUMS
psql -Xw -U pilot_restore -d postgres -v ON_ERROR_STOP=1 -f roles.sql >/dev/null
pg_restore --exit-on-error --create -U pilot_restore -d postgres app.dump
pg_restore --exit-on-error --create -U pilot_restore -d postgres keycloak.dump
if [ "$profile" = remediation ]; then
    tenants=4; students=10801; identities=12; invoices_min=34; attendance=4; queue=3; receipts=4
elif [ "$profile" = phase7d ]; then
    tenants=4; students=10800; identities=12; invoices_min=4; attendance=4; queue=3; receipts=3
else
    tenants=2; students=450; identities=6; invoices_min=2; attendance=2; queue=2; receipts=1
fi
if [ "$profile" = remediation ]; then migrations=12; unvalidated=0; else migrations=9; unvalidated=10; fi
psql -XwAt -U pilot_restore -d edunest -v ON_ERROR_STOP=1 -v tenants="$tenants" -v students="$students" \
    -v invoices_min="$invoices_min" -v attendance="$attendance" -v queue="$queue" -v receipts="$receipts" \
    -v migrations="$migrations" -v unvalidated="$unvalidated" <<'SQL'
SELECT 1 / ((SELECT count(*) FROM tenant) = :tenants AND (SELECT count(*) FROM hoc_vien) = :students
    AND (SELECT count(*) FROM bien_nhan_nhap_excel) = :receipts
    AND (SELECT count(*) FROM hoa_don_hoc_phi WHERE trang_thai='DA_THANH_TOAN') >= :invoices_min
    AND (SELECT count(*) FROM diem_danh) = :attendance
    AND (SELECT count(*) FROM nhat_ky_kiem_toan WHERE hanh_dong='XAC_NHAN_NOP_HOC_PHI') >= :invoices_min
    AND (SELECT count(*) FROM sms_reminder_event WHERE state='UNKNOWN') = :queue
    AND (SELECT count(*) FROM sms_reminder_attempt WHERE state='UNKNOWN' AND provider_code='FIXTURE') = :queue)::int;
SELECT 1 / ((SELECT count(*) FROM flyway_schema_history WHERE success)=:migrations
    AND (SELECT count(*) FROM pg_class WHERE relforcerowsecurity)=16
    AND (SELECT count(*) FROM pg_constraint WHERE contype='f' AND NOT convalidated)=:unvalidated
    AND (SELECT count(*) FROM pg_roles WHERE rolname='edunest_app' AND NOT rolsuper AND NOT rolbypassrls)=1
    AND has_table_privilege('edunest_app','hoc_vien','SELECT')
    AND (:migrations=9 OR NOT has_table_privilege('edunest_app','flyway_schema_history','INSERT,UPDATE,DELETE,TRUNCATE')))::int;
SELECT id AS tenant, (SELECT count(*) FROM hoc_vien h WHERE h.tenant_id=t.id) AS expected
FROM tenant t ORDER BY id LIMIT 1 \gset
SET ROLE edunest_app;
SELECT (count(*)=0)::int AS unscoped FROM hoc_vien \gset
SELECT set_config('app.tenant_id', :'tenant', false) \g /dev/null
SELECT ((SELECT count(*) FROM hoc_vien)=:expected AND :unscoped=1)::int AS correct \gset
SELECT 1 / :correct;
SQL
test "$(psql -XwAt -U pilot_restore -d keycloak -c "SELECT count(*) FROM user_entity WHERE email LIKE 'pilot-%@example.invalid' AND email_verified")" = "$identities"
printf 'PASS: profile=%s databases=2 tenants=%s students=%s identities=%s receipts=%s queue_events_attempts=%s FORCE_RLS=16\n' \
    "$profile" "$tenants" "$students" "$identities" "$receipts" "$queue"
RESTORE
printf 'restore_rto_seconds=%s\n' "$(($(date +%s) - clock))"
printf 'restore_peak_bytes='
docker exec "$name" cat /sys/fs/cgroup/memory.peak
docker rm -f -v "$name" >/dev/null
trap - EXIT

docker run --rm -i --pull never --network none --memory 96m --memory-swap 96m --entrypoint /bin/sh \
    --mount "type=volume,src=$backup_volume,dst=/input,readonly" \
    --mount "type=bind,src=$PWD/infra/backup/offhost.sh,dst=/offhost.sh,readonly" rclone/rclone:latest -s <<'CRYPT'
set -eu
umask 077
set -- /input/set-*
test "$#" -eq 1
name=${1##*/}
mkdir -p /lab/storage
export BACKUP_RCLONE_CONFIG=/lab/rclone.conf BACKUP_CRYPT_REMOTE=phase7a-local-crypt
secret=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
printf '[phase7a-local-crypt]\ntype = crypt\nremote = /lab/storage\npassword = %s\n' \
    "$(rclone obscure "$secret")" >"$BACKUP_RCLONE_CONFIG"
sh /offhost.sh push-local "$name" "$1"
sh /offhost.sh fetch-local "$name" /lab/fetched
cmp "$1/SHA256SUMS" /lab/fetched/SHA256SUMS
test -z "$(find /lab/storage -name app.dump -print)"
printf 'crypt_peak_bytes='
cat /sys/fs/cgroup/memory.peak
echo 'PASS: encrypted local round-trip, no network'
CRYPT
