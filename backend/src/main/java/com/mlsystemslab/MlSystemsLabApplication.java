/*
 * WHAT THIS FILE IS FOR
 * The entry point of the whole backend. Running main() starts Spring Boot, which creates every
 * component (controllers, services, repositories), connects to Postgres, runs Flyway migrations,
 * and starts the embedded Tomcat web server on port 8080.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   `make backend-run` -> ./gradlew bootRun -> main() below -> Spring scans com.mlsystemslab.**
 *   -> builds the DataSource (HikariCP) -> Flyway applies V1, V2... -> Hibernate validates entities
 *   -> Tomcat listens on :8080 -> requests reach the controllers.
 *
 * ON THE FRONTEND
 *   Nothing directly, but if this app is not running the dashboard shows "Backend: unreachable",
 *   and once it is up, /actuator/health turns the indicator to "Backend: UP".
 */
package com.mlsystemslab;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Entry point. Sits in the root package so component scanning covers every module
 * (catalog, experiment, execution, telemetry, artifact, shared).
 */
// @SpringBootApplication = three annotations in one:
//   @Configuration            -> this class may define beans
//   @EnableAutoConfiguration  -> configure DB pool, JPA, Flyway, web server from the classpath + application.yml
//   @ComponentScan            -> find @Service/@RestController/@Configuration classes in this package and below
// @ConfigurationPropertiesScan -> find @ConfigurationProperties records (e.g. WorkerProperties) and bind them
// @EnableScheduling            -> allow @Scheduled methods (ExperimentScheduler / Watchdog, Milestone 2b)
@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling
public class MlSystemsLabApplication {

    // Standard Java entry point; hands control to Spring Boot, which builds and starts everything.
    public static void main(String[] args) {
        SpringApplication.run(MlSystemsLabApplication.class, args);
    }
}
