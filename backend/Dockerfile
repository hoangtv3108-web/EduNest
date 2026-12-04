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

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 10001 edunest
COPY --from=build /app/target/*.jar app.jar
USER edunest
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
