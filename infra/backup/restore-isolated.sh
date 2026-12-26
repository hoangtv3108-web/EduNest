#!/bin/sh
set -eu
umask 077
test "$#" -eq 2
archive=$(realpath -- "$1")
image=$2
test -d "$archive"
(cd "$archive" && sha256sum -c SHA256SUMS)
name="edunest-restore-check-$$"
docker run -d --pull never --network none --name "$name" --memory 256m --memory-swap 256m \
    -e POSTGRES_USER=restore_operator -e POSTGRES_HOST_AUTH_METHOD=trust \
    --mount "type=bind,source=$archive,target=/snapshot,readonly" "$image" >/dev/null
trap 'docker rm -fv "$name" >/dev/null' EXIT
trap 'exit 1' HUP INT TERM
i=0
until docker exec "$name" pg_isready -h 127.0.0.1 -U restore_operator -d postgres >/dev/null 2>&1; do
    i=$((i + 1)); test "$i" -lt 30; sleep 2
done
docker exec "$name" psql -Xw -v ON_ERROR_STOP=1 -U restore_operator -d postgres -f /snapshot/roles.sql
for dump in app keycloak; do
    docker exec "$name" pg_restore --exit-on-error --create -U restore_operator -d postgres "/snapshot/$dump.dump"
done
docker exec "$name" psql -XwAt -v ON_ERROR_STOP=1 -U restore_operator -d edunest \
    -c 'SELECT count(*) AS forced_rls FROM pg_class WHERE relforcerowsecurity' \
    -c 'SELECT count(*) AS app_tenants FROM tenant' \
    -c 'SET ROLE edunest_app; SELECT 1 / (count(*) = 0)::int FROM hoc_vien; RESET ROLE;'
docker exec "$name" psql -XwAt -v ON_ERROR_STOP=1 -U restore_operator -d keycloak \
    -c 'SELECT count(*) AS realms FROM realm'
echo 'PASS: snapshot integrity and isolated restore completed'
