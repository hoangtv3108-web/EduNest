#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077

docker_cmd=(docker)
if ! docker info >/dev/null 2>&1; then docker_cmd=(sudo -n docker); fi
"${docker_cmd[@]}" info >/dev/null

compose() {
    "${docker_cmd[@]}" compose --env-file .env.production -p edunest \
        -f docker-compose.prod.yml -f infra/deployment/compose.2gb.yml \
        -f infra/deployment/compose.2gb-production.yml -f infra/deployment/compose.aws-demo.yml "$@"
}

init_env() {
    if [[ -e .env.production || -L .env.production ]]; then
        [[ -f .env.production && ! -L .env.production && $(stat -c '%a' .env.production) == 600 ]]
        return
    fi
    if "${docker_cmd[@]}" volume inspect edunest_pgdata >/dev/null 2>&1; then
        echo 'Existing PostgreSQL volume requires its matching .env.production. Restore that file from your secure copy.' >&2
        return 1
    fi
    python3 - <<'PY'
import secrets
with open('.env.production', 'x', encoding='utf-8') as env:
    env.write('APP_DOMAIN=app.edunest.test\nAUTH_DOMAIN=auth.edunest.test\nACME_EMAIL=no-reply@example.invalid\n')
    for key in ('POSTGRES_ADMIN_PASSWORD', 'DB_PASSWORD', 'FLYWAY_PASSWORD', 'KEYCLOAK_DB_PASSWORD',
                'KEYCLOAK_ADMIN_PASSWORD', 'KEYCLOAK_CLIENT_SECRET'):
        env.write(f'{key}={secrets.token_hex(32)}\n')
    env.write('''PRODUCTION_POSTGRES_IMAGE=edunest-postgres:7d-alpine-hardened
PILOT_KEYCLOAK_IMAGE=edunest-keycloak:7d-optimized
PILOT_BACKEND_IMAGE=edunest-backend:7d-tomcat-hardened
PILOT_FRONTEND_IMAGE=edunest-frontend:pilot-aws-demo
PRODUCTION_CADDY_IMAGE=edunest-caddy:7d-stable-hardened
SMTP_HOST=127.0.0.1
SMTP_PORT=9
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=no-reply@example.invalid
NOTIFICATION_ENABLED=false
NOTIFICATION_SCHEDULER_ENABLED=false
SMS_ENABLED=false
EMAIL_FALLBACK_ENABLED=false
''')
PY
}

check_config() {
    compose config --format json | python3 -c '
import json, sys
s = json.load(sys.stdin)["services"]
expected = {"db":"edunest-postgres:7d-alpine-hardened", "keycloak":"edunest-keycloak:7d-optimized",
 "backend":"edunest-backend:7d-tomcat-hardened", "frontend":"edunest-frontend:pilot-aws-demo",
 "caddy":"edunest-caddy:7d-stable-hardened"}
assert all(s[name]["image"] == image for name, image in expected.items()), "unexpected pilot image refs"
for name in expected.keys() - {"caddy"}:
    assert not s[name].get("ports"), f"unexpected published ports on {name}"
ports = s["caddy"]["ports"]
assert len(ports) == 1 and ports[0]["host_ip"] == "127.0.0.1" and str(ports[0]["published"]) == "443"
be, kc = s["backend"]["environment"], s["keycloak"]["environment"]
assert be["KEYCLOAK_ISSUER_URI"] == "https://auth.edunest.test/realms/edunest"
assert be["DB_USER"] == "edunest_app" and be["FLYWAY_USER"] == "edunest_owner"
assert not any(key in kc for key in ("KC_PROXY","KC_HOSTNAME_STRICT_HTTPS","KC_HOSTNAME_ADMIN_URL","KEYCLOAK_ADMIN","KEYCLOAK_ADMIN_PASSWORD"))
assert all(str(be[key]).lower() == "false" for key in ("NOTIFICATION_ENABLED","NOTIFICATION_SCHEDULER_ENABLED","SMS_ENABLED","EMAIL_FALLBACK_ENABLED"))
print("PASS: image references, loopback publishing, Keycloak v2 and disabled outbound notifications")'
}

probe_keycloak() {
    compose exec -T keycloak bash -ec '
        exec 3<>/dev/tcp/127.0.0.1/9000
        printf "GET /health/ready HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n" >&3
        IFS= read -rt 3 status <&3
        [[ "$status" == HTTP/*" 200 "* ]]
        grep -Eq "\"status\"[[:space:]]*:[[:space:]]*\"UP\"" <&3
        for realm in master edunest; do
            exec 4<>/dev/tcp/127.0.0.1/8080
            printf "GET /realms/%s/.well-known/openid-configuration HTTP/1.1\r\nHost: auth.edunest.test\r\nConnection: close\r\n\r\n" "$realm" >&4
            IFS= read -rt 3 status <&4
            [[ "$status" == HTTP/*" 200 "* ]]
            exec 4>&-
        done
    '
}

wait_for() {
    local limit=$((SECONDS + 180))
    until "$@" >/dev/null 2>&1; do
        if (( SECONDS >= limit )); then echo "Timed out waiting for $1" >&2; return 1; fi
        sleep 3
    done
}

admin_action() {
    compose exec -T keycloak bash -se -- "$@" <<'KEYCLOAK'
set -euo pipefail
umask 077
dir=$(mktemp -d)
trap 'rm -f -- "$dir/cli"; rmdir -- "$dir"' EXIT
kcadm=/opt/keycloak/bin/kcadm.sh
KC_CLI_PASSWORD="$KC_BOOTSTRAP_ADMIN_PASSWORD" "$kcadm" config credentials \
    --config "$dir/cli" --server http://127.0.0.1:8080 --realm master --user "$KC_BOOTSTRAP_ADMIN_USERNAME"
test -s "$dir/cli"
case "$1" in
    provision) /opt/keycloak/bin/edunest-provision.sh "$dir/cli" ;;
    verify-email)
        email=$2
        [[ "$email" =~ ^[a-zA-Z0-9._+-]+@example\.invalid$ ]]
        rows=$("$kcadm" get users --config "$dir/cli" -r edunest -q "email=$email" -q exact=true --fields id --format csv --noquotes)
        [[ "$rows" =~ ^[0-9a-fA-F-]{36}$ ]]
        "$kcadm" update "users/$rows" --config "$dir/cli" -r edunest -s emailVerified=true
        result=$("$kcadm" get "users/$rows" --config "$dir/cli" -r edunest --fields emailVerified --format csv --noquotes)
        [[ "$result" == true ]]
        echo 'PASS: synthetic demo email verified'
        ;;
esac
KEYCLOAK
}

verify_service_account() {
    local id ip
    id=$(compose ps -q keycloak)
    ip=$("${docker_cmd[@]}" inspect --format '{{(index .NetworkSettings.Networks "edunest_default").IPAddress}}' "$id")
    compose exec -T keycloak printenv KC_BACKEND_CLIENT_SECRET | python3 infra/deployment/aws-demo-probe.py service-account "$ip"
}

case "${1:-}" in
    deploy)
        init_env
        check_config
        while read -r digest ref; do
            actual=$("${docker_cmd[@]}" image inspect --format '{{.Id}} {{.Os}}/{{.Architecture}}' "$ref")
            if [[ "$actual" != "$digest linux/amd64" ]]; then
                echo "Unexpected digest or architecture: $ref" >&2
                exit 1
            fi
        done < infra/deployment/aws-demo-images.txt
        compose up -d --no-build --pull never --wait --wait-timeout 120 db
        compose exec -T db sh -ec 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d edunest -c "SELECT 1/(count(*)=2)::int FROM pg_roles WHERE rolname IN ('\''edunest_app'\'','\''edunest_owner'\'') AND NOT rolsuper AND NOT rolbypassrls"'
        compose up -d --no-build --pull never --no-deps keycloak
        wait_for probe_keycloak
        echo 'PASS: Keycloak readiness UP'
        admin_action provision
        verify_service_account
        compose up -d --no-build --pull never --no-deps backend
        backend_id=$(compose ps -q backend)
        backend_ip=$("${docker_cmd[@]}" inspect --format '{{(index .NetworkSettings.Networks "edunest_default").IPAddress}}' "$backend_id")
        wait_for python3 infra/deployment/aws-demo-probe.py backend "$backend_ip"
        compose up -d --no-build --pull never --no-deps frontend caddy
        compose ps
        ;;
    smoke)
        wait_for probe_keycloak
        verify_service_account
        ca=$(mktemp)
        trap 'rm -f -- "$ca"' EXIT
        check_https() {
            compose exec -T caddy cat /data/caddy/pki/authorities/local/root.crt > "$ca" &&
                python3 infra/deployment/aws-demo-probe.py https "$ca"
        }
        wait_for check_https
        check_https
        ;;
    ca) compose exec -T caddy cat /data/caddy/pki/authorities/local/root.crt ;;
    verify-email) [[ $# == 2 ]]; admin_action verify-email "$2" ;;
    ps|logs) compose "$@" ;;
    backup) compose --profile backup run --rm --pull never --no-deps backup --once ;;
    *) echo 'Usage: aws-demo.sh deploy | smoke | ca | verify-email EMAIL | ps | logs [SERVICE] | backup' >&2; exit 2 ;;
esac
