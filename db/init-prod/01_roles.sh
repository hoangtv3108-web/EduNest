#!/bin/sh
# Khởi tạo role + database cho môi trường THẬT. Mật khẩu lấy từ biến môi trường (bắt buộc, không có mặc định).
# Chỉ chạy một lần, khi volume dữ liệu còn trống.
: "${APP_DB_PASSWORD:?Thiếu APP_DB_PASSWORD}" "${OWNER_DB_PASSWORD:?Thiếu OWNER_DB_PASSWORD}" "${KEYCLOAK_DB_PASSWORD:?Thiếu KEYCLOAK_DB_PASSWORD}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_pw="$APP_DB_PASSWORD" -v owner_pw="$OWNER_DB_PASSWORD" -v kc_pw="$KEYCLOAK_DB_PASSWORD" <<'EOSQL'
CREATE ROLE keycloak      LOGIN PASSWORD :'kc_pw';
CREATE ROLE edunest_owner LOGIN PASSWORD :'owner_pw';
CREATE ROLE edunest_app   LOGIN PASSWORD :'app_pw'
  NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;

CREATE DATABASE keycloak OWNER keycloak;

ALTER DATABASE edunest OWNER TO edunest_owner;
GRANT CONNECT ON DATABASE edunest TO edunest_app;

\connect edunest

ALTER DEFAULT PRIVILEGES FOR ROLE edunest_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO edunest_app;
EOSQL