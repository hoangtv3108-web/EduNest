#!/bin/sh
set -eu
umask 077

root=${BACKUP_DIR:-/backups}
keep=${BACKUP_KEEP_DAYS:-14}
interval=${BACKUP_INTERVAL_SECONDS:-86400}
min_kib=${BACKUP_MIN_FREE_KIB:-102400}
mode=${1:---once}
app_db=${BACKUP_APP_DB:-edunest}
identity_db=${BACKUP_IDENTITY_DB:-keycloak}

for value in "$keep" "$interval" "$min_kib"; do
    case "$value" in ''|*[!0-9]*) echo '[backup] invalid numeric configuration' >&2; exit 2;; esac
    if [ "$value" -le 0 ]; then exit 2; fi
done
case "$mode" in --once|--loop) ;; *) exit 2;; esac
for database in "$app_db" "$identity_db"; do
    case "$database" in ''|-*|*[!a-zA-Z0-9_]*) echo '[backup] invalid database name' >&2; exit 2;; esac
done
test "$app_db" != "$identity_db"

# Run in a subshell so cleanup and exit codes apply independently to each backup.
backup() (
    set -eu
    stamp=$(date -u +%Y%m%dT%H%M%SZ)
    stage=''
    trap 'rc=$?; if [ -n "$stage" ]; then
        rm -f -- "$stage/app.dump" "$stage/keycloak.dump" "$stage/roles.sql" "$stage/metadata.txt" "$stage/SHA256SUMS"
        rmdir -- "$stage"
    fi; if [ "$rc" -ne 0 ]; then echo "[backup] FAILED $stamp rc=$rc" >&2; fi' EXIT
    trap 'exit 1' HUP INT TERM
    mkdir -p -- "$root"
    free=$(df -Pk -- "$root" | awk 'END { print $4 }')
    test "$free" -ge "$min_kib"
    stage=$(mktemp -d "$root/.stage.XXXXXXXX")
    final="$root/set-$stamp-${stage##*.}"

    pg_dump --no-password --format=custom --create --lock-wait-timeout=10s --dbname="$app_db" --file="$stage/app.dump"
    pg_dump --no-password --format=custom --create --lock-wait-timeout=10s --dbname="$identity_db" --file="$stage/keycloak.dump"
    pg_dumpall --no-password --roles-only --no-role-passwords --database="$app_db" --file="$stage/roles.sql"
    (
        cd "$stage"
        test -s app.dump && test -s keycloak.dump && test -s roles.sql
        pg_restore --create --file=- app.dump >/dev/null
        pg_restore --create --file=- keycloak.dump >/dev/null
        printf 'started_utc=%s\nfinished_utc=%s\napp_database=%s\nidentity_database=%s\n' \
            "$stamp" "$(date -u +%Y%m%dT%H%M%SZ)" "$app_db" "$identity_db" >metadata.txt
        sha256sum app.dump keycloak.dump roles.sql metadata.txt >SHA256SUMS
        sha256sum --check --status SHA256SUMS
    )
    mv -- "$stage" "$final"
    stage=''
    echo "[backup] VERIFIED $final"
    find "$root" -mindepth 1 -maxdepth 1 -type d -name 'set-*' -mtime "+$keep" \
        -exec sh -eu -c '
            for dir do
                [ -f "$dir/SHA256SUMS" ] || continue
                rm -f -- "$dir/app.dump" "$dir/keycloak.dump" "$dir/roles.sql" "$dir/metadata.txt" "$dir/SHA256SUMS"
                rmdir -- "$dir"
            done
        ' sh {} +
)

if [ "$mode" = --once ]; then
    backup
else
    while true; do
        rc=0
        sh "$0" --once || rc=$?
        if [ "$rc" -ne 0 ]; then echo "[backup] attempt exited $rc" >&2; fi
        sleep "$interval"
    done
fi
