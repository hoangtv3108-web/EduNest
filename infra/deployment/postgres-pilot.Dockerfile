FROM postgres:18.7-alpine3.24

RUN apk add --no-cache --upgrade \
    "busybox>=1.37.0-r32" \
    "busybox-binsh>=1.37.0-r32" \
    "ssl_client>=1.37.0-r32"
