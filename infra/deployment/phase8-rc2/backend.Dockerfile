FROM edunest-backend:phase8-rc1

USER root
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends --only-upgrade \
           libc6 libc-bin libc-gconv-modules-extra locales \
    && for package in libc6 libc-bin libc-gconv-modules-extra locales; do \
           dpkg --compare-versions "$(dpkg-query -W -f='${Version}' "$package")" ge 2.43-2ubuntu2.8 || exit 1; \
       done \
    && rm -rf /var/lib/apt/lists/*
USER edunest
