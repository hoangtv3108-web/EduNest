#!/usr/bin/env bash
set -euo pipefail

KCADM="/opt/keycloak/bin/kcadm.sh"
REALM="edunest"
CONFIG="${1:?Admin CLI config path required}"

kc() {
    /bin/bash "$KCADM" "$@" --config "$CONFIG"
}

fail() {
    echo "FAIL: $*" >&2
    exit 1
}

find_id() {
    local rows="$1"
    local expected="$2"
    local id name found="" count=0

    while IFS=, read -r id name; do
        name="${name%$'\r'}"

        if [[ "$name" == "$expected" ]]; then
            found="$id"
            count=$((count + 1))
        fi
    done <<< "$rows"

    if [[ "$count" -ne 1 || -z "$found" ]]; then
        fail "Expected exactly one object: $expected"
    fi

    printf '%s' "$found"
}

contains_scope() {
    local rows="$1"
    local expected="$2"
    local line

    while IFS= read -r line; do
        line="${line%$'\r'}"

        if [[ "$line" == "$expected" ]]; then
            return 0
        fi
    done <<< "$rows"

    return 1
}

clients="$(kc get clients -r "$REALM" \
    --fields id,clientId --format csv --noquotes)"

backend_id="$(find_id "$clients" "edunest-backend")"
web_id="$(find_id "$clients" "edunest-web")"

scopes="$(kc get client-scopes -r "$REALM" \
    --fields id,name --format csv --noquotes)"

scope_id="$(find_id "$scopes" "kc-admin-api")"

web_defaults="$(kc get \
    "clients/$web_id/default-client-scopes" \
    -r "$REALM" --fields name --format csv --noquotes)"

web_optional="$(kc get \
    "clients/$web_id/optional-client-scopes" \
    -r "$REALM" --fields name --format csv --noquotes)"

if contains_scope "$web_defaults" "kc-admin-api" ||
   contains_scope "$web_optional" "kc-admin-api"; then
    fail "Unexpected kc-admin-api on edunest-web"
fi

echo "PASS: Frontend has no kc-admin-api scope"

backend_defaults="$(kc get \
    "clients/$backend_id/default-client-scopes" \
    -r "$REALM" --fields name --format csv --noquotes)"

if contains_scope "$backend_defaults" "kc-admin-api"; then
    echo "PASS: kc-admin-api already assigned"
else
    kc update \
        "clients/$backend_id/default-client-scopes/$scope_id" \
        -r "$REALM" -n

    echo "PASS: kc-admin-api assignment completed"
fi

verified="$(kc get \
    "clients/$backend_id/default-client-scopes" \
    -r "$REALM" --fields name --format csv --noquotes)"

contains_scope "$verified" "kc-admin-api" ||
    fail "Backend scope verification failed"

echo "PASS: Backend default scope verified"
echo "PASS: KEYCLOAK PROVISIONING"
