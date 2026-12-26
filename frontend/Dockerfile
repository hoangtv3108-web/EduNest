FROM node:24-alpine AS build
WORKDIR /app
# Địa chỉ Keycloak mà TRÌNH DUYỆT truy cập được; được nướng vào bundle lúc build.
ARG VITE_KEYCLOAK_URL
ENV VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine@sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8
RUN apk upgrade --no-cache
# NGINX_MODE=dev  -> HTTPS tự ký trên 443 (docker-compose.yml)
# NGINX_MODE=prod -> HTTP nội bộ sau Caddy, có CSP + giới hạn tần suất (docker-compose.prod.yml)
ARG NGINX_MODE=dev
COPY nginx.conf /tmp/nginx.dev.conf
COPY nginx.prod.conf.template /tmp/nginx.prod.conf.template
RUN if [ "$NGINX_MODE" = "prod" ]; then \
    mkdir -p /etc/nginx/templates && cp /tmp/nginx.prod.conf.template /etc/nginx/templates/default.conf.template; \
    else \
    cp /tmp/nginx.dev.conf /etc/nginx/conf.d/default.conf; \
    fi && rm -f /tmp/nginx.dev.conf /tmp/nginx.prod.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
