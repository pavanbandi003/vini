FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY server-java/pom.xml server-java/pom.xml
COPY server-java/src server-java/src
COPY src/stories.json src/stories.json
RUN mvn -B -f server-java/pom.xml package -DskipTests

FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S vini && adduser -S vini -G vini
WORKDIR /app
COPY --from=build /workspace/server-java/target/vini-api-1.0.0.jar app.jar
USER vini
EXPOSE 8787
ENV HOST=0.0.0.0
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
