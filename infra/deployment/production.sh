#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."

env_file=${EDUNEST_ENV_FILE:-.env.production}
test -f "$env_file"
compose() {
    docker compose --env-file "$env_file" -p edunest \
        -f docker-compose.prod.yml -f infra/deployment/compose.2gb.yml \
        -f infra/deployment/compose.2gb-production.yml "$@"
}

case "${1:-}" in
    health)
        compose ps
        test "$#" -eq 3
        app=$2
        auth=$3
        curl --fail --silent --show-error --max-time 15 "https://$app/" -o /dev/null
        curl --fail --silent --show-error --max-time 15 \
            "https://$auth/realms/edunest/.well-known/openid-configuration" |
            python3 -c 'import json,sys; assert json.load(sys.stdin)["issuer"] == sys.argv[1]' "https://$auth/realms/edunest"
        unauthorized=$(curl --silent --show-error --max-time 15 -o /dev/null -w '%{http_code}' \
            "https://$app/api/hoc-vien?page=0")
        test "$unauthorized" = 401
        ;;
    deploy|update|rollback)
        test "$#" -eq 3
        archive=$(realpath -- "$2")
        checksum=$(realpath -- "$3")
        # The checksum file contains one SHA-256 and the archive basename.
        expected=$(awk 'NR==1 {print $1} END {if (NR != 1) exit 1}' "$checksum")
        actual=$(sha256sum "$archive" | cut -d ' ' -f 1)
        test "$expected" = "$actual"
        docker load -i "$archive"
        compose config --quiet
        compose up -d --no-build --pull never --wait --wait-timeout 180
        compose ps
        ;;
    backup)
        compose --profile backup run --rm --pull never --no-deps backup --once
        ;;
    *) echo 'Usage: production.sh health APP_DOMAIN AUTH_DOMAIN | deploy/update/rollback ARCHIVE CHECKSUM_FILE | backup' >&2; exit 2;;
esac
