FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q -Dmaven.wagon.http.retryHandler.count=5 dependency:go-offline \
    || (sleep 20 && mvn -B -q -Dmaven.wagon.http.retryHandler.count=5 dependency:go-offline) \
    || (sleep 60 && mvn -B -q -Dmaven.wagon.http.retryHandler.count=5 dependency:go-offline)
COPY src ./src
RUN mvn -B -q -Dmaven.wagon.http.retryHandler.count=5 package -DskipTests \
    || (sleep 20 && mvn -B -q -Dmaven.wagon.http.retryHandler.count=5 package -DskipTests) \
    || (sleep 60 && mvn -B -q -Dmaven.wagon.http.retryHandler.count=5 package -DskipTests)

FROM eclipse-temurin:21-jre@sha256:29a28010cbba870b62ada5c495c258393aef8476c9ba886059de4901024bbd6b
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends --only-upgrade \
        libc-bin libc6 libc-gconv-modules-extra locales login.defs passwd \
    && rm -rf /var/lib/apt/lists/* \
    # This container starts Java directly and does not use the base image supervisor.
    && rm -f /usr/bin/pebble \
    && useradd --system --uid 10001 edunest
COPY --from=build /app/target/*.jar app.jar
USER edunest
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
