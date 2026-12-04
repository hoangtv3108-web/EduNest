#!/bin/sh
# Sao lưu hằng ngày hai CSDL (edunest + keycloak) bằng pg_dump định dạng custom, giữ 14 ngày.
# Chạy bằng tài khoản quản trị Postgres (superuser nên không bị RLS chặn).
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
INTERVAL="${BACKUP_INTERVAL_SECONDS:-86400}"
while true; do
  STAMP=$(date +%Y%m%d-%H%M%S)
  for DB in edunest keycloak; do
    OUT="/backups/${DB}-${STAMP}.dump"
    if pg_dump -Fc -d "$DB" -f "$OUT.tmp"; then
      mv "$OUT.tmp" "$OUT"
      echo "[backup] OK  $OUT"
    else
      rm -f "$OUT.tmp"
      echo "[backup] LỖI khi sao lưu $DB" >&2
    fi
  done
  find /backups -name '*.dump' -mtime +"$KEEP_DAYS" -delete
  sleep "$INTERVAL"
done