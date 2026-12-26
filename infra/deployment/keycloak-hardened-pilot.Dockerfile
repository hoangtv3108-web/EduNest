FROM edunest-keycloak:7d-hardened

USER 0

RUN chmod 0755 /opt/keycloak/bin/kcadm.sh

COPY --chown=1000:0 --chmod=0755 infra/deployment/provision-keycloak.sh /opt/keycloak/bin/edunest-provision.sh

USER 1000

ENV KC_DB=postgres
ENV KC_HEALTH_ENABLED=true
ENV KC_METRICS_ENABLED=true

RUN /bin/bash /opt/keycloak/bin/kc.sh build \
    --db=postgres \
    --health-enabled=true \
    --metrics-enabled=true
