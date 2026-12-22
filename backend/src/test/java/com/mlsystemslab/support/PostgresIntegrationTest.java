/*
 * WHAT THIS FILE IS FOR
 * A base class for tests that need a REAL PostgreSQL (not an in-memory fake). A test class only has
 * to write `extends PostgresIntegrationTest` to get one.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ./gradlew build / make backend-test
 *   -> first integration test class loads -> static block starts a throwaway postgres:17-alpine
 *      container in Docker (Testcontainers)
 *   -> @ServiceConnection points Spring's DataSource at it (no URL/password wiring)
 *   -> Spring starts the app: Flyway applies V1, V2 into the empty container DB, Hibernate validates
 *   -> tests run against it; the container is removed when the test JVM exits.
 *   CI (GitHub Actions) does the same using the runner's Docker.
 *
 * ON THE FRONTEND
 *   Nothing: test infrastructure only.
 */
package com.mlsystemslab.support;

import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.springframework.test.context.TestPropertySource;

/**
 * Base class for tests that need a real PostgreSQL.
 *
 * <p>Singleton-container pattern: the container is started once per test JVM (static initializer)
 * and shared by every subclass. It is deliberately NOT managed by {@code @Testcontainers}/{@code @Container},
 * which would stop it after the first test class, while Spring's cached application context
 * would still point at it. Testcontainers' Ryuk sidecar removes the container when the JVM exits.
 * {@link ServiceConnection} points Spring's DataSource at it, so no URL/credentials wiring is needed.
 */
// No background catalog sync, dispatch or watchdog in tests: they would call a real worker. Inherited by every subclass.
@TestPropertySource(properties = { "mlsl.catalog.auto-sync=false", "mlsl.execution.enabled=false" })
public abstract class PostgresIntegrationTest { // abstract: never run on its own, only extended

    // static = one container shared by ALL test classes in the run (fast: started only once).
    // Same image as docker-compose.yml, so tests see the same Postgres version as development.
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    // Runs once, when the class is first loaded: starts the container (a few seconds).
    static {
        POSTGRES.start();
    }
}
