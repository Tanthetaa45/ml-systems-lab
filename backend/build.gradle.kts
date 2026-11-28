/*
 * WHAT THIS FILE IS FOR
 * The backend's build definition (replaces the old Maven pom.xml). It says which Java version to
 * compile with, which libraries the app and its tests need, and how to package and test it.
 * Written in the Gradle Kotlin DSL (.kts): plain Kotlin, so the IDE autocompletes and type-checks it.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   make backend-run  -> ./gradlew bootRun   (start the app; needs Postgres: make db-up)
 *   make backend-test -> ./gradlew build     (compile, run all tests incl. Testcontainers, package)
 *   CI and the Dockerfile run the same ./gradlew wrapper, so everyone uses the exact Gradle version
 *   pinned in gradle/wrapper/gradle-wrapper.properties.
 *   Output: build/libs/ml-systems-lab-backend-0.1.0-SNAPSHOT.jar (runnable: java -jar ...)
 *
 * ON THE FRONTEND
 *   Nothing directly: this only builds the server the frontend talks to.
 */
import org.springframework.boot.gradle.plugin.SpringBootPlugin

plugins {
    java                                              // compile Java, run JUnit tests, build jars
    id("org.springframework.boot") version "4.1.3"   // bootRun / bootJar tasks; same Boot version as before
}

group = "com.mlsystemslab"
version = "0.1.0-SNAPSHOT"
description = "Experiment orchestration, catalog and persistence for ML Systems Lab"

java {
    // Toolchain: compile and test with JDK 25 even if Gradle itself runs on another JDK.
    // Gradle finds installed JDKs automatically (e.g. ~/Library/Java/JavaVirtualMachines/temurin-25.jdk).
    toolchain {
        languageVersion = JavaLanguageVersion.of(25)
    }
}

repositories {
    mavenCentral() // Gradle downloads the same libraries from the same place Maven did
}

dependencies {
    // Spring Boot's "bill of materials": pins compatible versions for every Spring/Hibernate/Jackson/
    // Testcontainers library below, so they need no version numbers (what the Maven parent POM did).
    // Declared on `implementation`, it also applies to runtime and test classpaths, which extend it.
    implementation(platform(SpringBootPlugin.BOM_COORDINATES))

    // ---- HTTP API (Spring MVC on embedded Tomcat) and outbound HTTP to the Python worker
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.springframework.boot:spring-boot-starter-restclient")

    // ---- Persistence: JPA/Hibernate, Flyway migrations, PostgreSQL driver
    implementation("org.springframework.boot:spring-boot-starter-data-jpa")
    implementation("org.springframework.boot:spring-boot-starter-flyway")
    implementation("org.flywaydb:flyway-database-postgresql")
    runtimeOnly("org.postgresql:postgresql") // needed at runtime only; code never imports it

    // ---- Bean Validation (@NotNull, @NotBlank, ...) and /actuator/health
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.springframework.boot:spring-boot-starter-actuator")

    // ---- Tests: JUnit 5, AssertJ, MockMvc, JPA test slices, real Postgres via Testcontainers
    testImplementation("org.springframework.boot:spring-boot-starter-test")
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
    testImplementation("org.springframework.boot:spring-boot-testcontainers")
    testImplementation("org.testcontainers:testcontainers-postgresql")
    testImplementation("org.testcontainers:testcontainers-junit-jupiter")
    // Gradle (unlike Maven Surefire) needs the JUnit Platform launcher on the test runtime classpath.
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.test {
    useJUnitPlatform() // run JUnit 5 (Jupiter) tests
    testLogging {
        events("failed")                 // print failing tests in the console
        exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
    }
}

// Only build the runnable "fat" jar (app + all libraries). Without this, Gradle also produces a
// "-plain.jar" of just our classes, and the Dockerfile's build/libs/*.jar would match two files.
tasks.jar {
    enabled = false
}
