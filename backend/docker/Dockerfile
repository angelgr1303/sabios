FROM eclipse-temurin:21-jre-jammy

WORKDIR /app
COPY build/libs/app.jar /app/app.jar

# Zona horaria explícita: los gates de lock comparan la zona de la JVM contra
# kickoffs en UTC (ver ClockConfig).
ENV TZ=UTC
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75 -Duser.timezone=UTC"
EXPOSE 8085

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
