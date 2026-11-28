# ---- build stage ----
# A full JDK 25 image; the Gradle wrapper (./gradlew) downloads the pinned Gradle version itself.
FROM eclipse-temurin:25-jdk AS build
WORKDIR /src
# Build scripts first: this layer (and the dependency download below) is cached by Docker and only
# re-runs when the build files change, not on every source edit.
COPY gradlew settings.gradle.kts build.gradle.kts ./
COPY gradle ./gradle
RUN ./gradlew --no-daemon -q dependencies > /dev/null
COPY src ./src
# Tests run in CI (they need Docker for Testcontainers); here we only package the runnable jar.
RUN ./gradlew --no-daemon -q bootJar

# ---- runtime stage ----
FROM eclipse-temurin:25-jre
RUN useradd --system --uid 10001 app
WORKDIR /app
COPY --from=build /src/build/libs/*.jar app.jar
USER app
EXPOSE 8080
ENV LOG_FORMAT=ecs
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
