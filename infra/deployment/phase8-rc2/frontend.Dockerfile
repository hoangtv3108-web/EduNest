FROM edunest-frontend:phase8-rc1

# Alpine 3.24 vendor-signed fixes. Preserve the compiled SPA and Nginx config.
RUN apk upgrade --no-cache busybox busybox-binsh ssl_client zlib libcrypto3 libssl3 libxml2 \
    && for spec in 'busybox 1.37.0-r32' 'busybox-binsh 1.37.0-r32' 'ssl_client 1.37.0-r32' \
           'zlib 1.4-r0' 'libcrypto3 3.5.10-r0' 'libssl3 3.5.10-r0' 'libxml2 2.13.9-r5'; do \
           set -- $spec; installed="$(awk -F: -v pkg="$1" '$1=="P" { p=$2 } $1=="V" && p==pkg { print $2 }' /lib/apk/db/installed)"; \
           [ -n "$installed" ] && [ "$(apk version -t "$installed" "$2")" != '<' ] || exit 1; \
       done
