# syntax=docker/dockerfile:1.7

# -----------------------------------------------------------------------------
# Production image for the Sabios backend (Spring Boot 3.3 + Java 21).
#
# Build context expected: repository root (so `backend/` is visible).
# Image is consumed by ops/docker-compose.prod.yml on the Hetzner VPS.
# -----------------------------------------------------------------------------

# Stage 1: build the fat jar with Gradle.
FROM gradle:8.7-jdk21 AS build
WORKDIR /workspace
COPY backend/build.gradle backend/settings.gradle /workspace/
COPY backend/src /workspace/src
RUN gradle build -x test --no-daemon

# Stage 2: minimal JRE runtime running as an unprivileged user.
FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S sabios && adduser -S sabios -G sabios
WORKDIR /app
COPY --from=build /workspace/build/libs/sabios.jar /app/sabios.jar
RUN mkdir -p /app/uploads && chown -R sabios:sabios /app
USER sabios
EXPOSE 8085
# Zona horaria explícita: los gates de lock/reveal comparan LocalDateTime.now()
# (zona de la JVM) contra kickoffs guardados en UTC — no dependas del default
# de la imagen base.
ENV TZ=UTC
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=5 \
  CMD wget -qO- http://localhost:8085/actuator/health | grep -q '"status":"UP"' || exit 1
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-Duser.timezone=UTC", "-jar", "/app/sabios.jar"]
