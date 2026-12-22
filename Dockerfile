# Vidyaa Vikas ERP: Spring Boot server for cloud hosting (Render, Railway, Fly.io or any Docker host)
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src/backend
COPY backend/ ./
RUN chmod +x mvnw && ./mvnw -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY public/ public/
COPY server/rules.js server/bridge.js server/
COPY --from=build /src/backend/target/vidyaa-vikas-erp.jar backend/vidyaa-vikas-erp.jar
ENV VV_DATA=/app/data
EXPOSE 8090
CMD ["java", "-XX:MaxRAMPercentage=70", "-Xss1m", "-XX:+UseSerialGC", "-jar", "backend/vidyaa-vikas-erp.jar", "--root=/app"]
