#!/bin/sh
# Publish or retrieve a Phase 6 backup set through an rclone crypt remote.
set -eu
umask 077
operation=${1:-}
set_name=${2:-}
directory=${3:-}
: "${BACKUP_RCLONE_CONFIG:?Specify a private rclone configuration}"
: "${BACKUP_CRYPT_REMOTE:?Specify the name of the rclone crypt remote}"
case "$BACKUP_CRYPT_REMOTE" in ''|*[!a-z0-9-]*) exit 2;; esac
case "$set_name" in set-[0-9]*-*) ;; *) exit 2;; esac
case "$set_name" in *[!a-zA-Z0-9-]*) exit 2;; esac
case "$operation" in
  push-local|fetch-local) test "$BACKUP_CRYPT_REMOTE" = phase7a-local-crypt ;;
  push-approved|fetch-approved) test "${BACKUP_OFFHOST_APPROVED:-}" = yes ;;
  *) exit 2 ;;
esac
test -n "$directory"
rc() {
    case "$operation" in
      *-local) env -i PATH="$PATH" rclone --config "$BACKUP_RCLONE_CONFIG" --contimeout 15s --timeout 2m --retries 2 "$@" ;;
      *) rclone --config "$BACKUP_RCLONE_CONFIG" --contimeout 15s --timeout 2m --retries 2 "$@" ;;
    esac
}
rc listremotes --long | awk -v target="$BACKUP_CRYPT_REMOTE:" '$1==target && $2=="crypt" { found=1 } END { exit !found }'
case "$operation" in
  *-local)
    backing=$(rc config redacted "$BACKUP_CRYPT_REMOTE" | awk '$1=="remote" && $2=="=" { print $3 }')
    case "$backing" in /lab/*) ;; *) exit 2;; esac
    case "$backing" in *:*|*/../*|*/..) exit 2;; esac
    ;;
esac
remote="$BACKUP_CRYPT_REMOTE:$set_name"
files='app.dump keycloak.dump roles.sql metadata.txt SHA256SUMS'

verify() (
    cd "$1"
    awk '{
        name=$2; sub(/^\*/, "", name);
        if (NF!=2 || length($1)!=64 || $1 ~ /[^0-9a-f]/ ||
          name !~ /^(app\.dump|keycloak\.dump|roles\.sql|metadata\.txt)$/ || seen[name]++) exit 1
    } END { if (NR != 4) exit 1 }' SHA256SUMS
    sha256sum -c SHA256SUMS >/dev/null
)

manifest_hash() { sha256sum "$1/SHA256SUMS" | awk '{print $1}'; }

stage=$(mktemp -d)
cleanup() {
    result=$?
    for file in $files VERIFIED; do rm -f -- "$stage/$file"; done
    rmdir -- "$stage" || :
    if [ "$result" -ne 0 ]; then echo "[offhost] FAILED operation=$operation rc=$result" >&2; fi
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

case "$operation" in
  push-*)
    verify "$directory"
    for file in $files; do
        rc copyto --immutable --size-only "$directory/$file" "$remote/$file"
        rc copyto "$remote/$file" "$stage/$file"
    done
    verify "$stage"
    test "$(manifest_hash "$stage")" = "$(manifest_hash "$directory")"
    manifest_hash "$stage" >"$stage/VERIFIED"
    rc copyto --immutable --size-only "$stage/VERIFIED" "$remote/VERIFIED"
    test "$(rc cat "$remote/VERIFIED")" = "$(manifest_hash "$directory")"
    ;;
  fetch-*)
    rc copyto "$remote/VERIFIED" "$stage/VERIFIED"
    for file in $files; do rc copyto "$remote/$file" "$stage/$file"; done
    verify "$stage"
    test "$(manifest_hash "$stage")" = "$(cat "$stage/VERIFIED")"
    mkdir -m 700 -- "$directory"
    for file in $files; do cp -- "$stage/$file" "$directory/$file"; done
    ;;
esac
echo "[offhost] VERIFIED operation=$operation set=$set_name"
