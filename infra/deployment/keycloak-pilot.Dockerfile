FROM quay.io/keycloak/keycloak:24.0.5
RUN /opt/keycloak/bin/kc.sh build --db=postgres
