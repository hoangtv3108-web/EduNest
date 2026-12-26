FROM caddy:2.11.9-builder AS builder

RUN xcaddy build 31f9f0cb99491fdd1a27f82793b78d216c5b2a76 \
    --output /usr/bin/caddy

FROM edunest-caddy:7d-remediation

COPY --from=builder /usr/bin/caddy /usr/bin/caddy
