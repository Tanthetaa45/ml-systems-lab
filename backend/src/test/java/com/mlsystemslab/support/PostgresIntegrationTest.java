package com.mlsystemslab.support;

import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Base class for tests that need a real PostgreSQL.
 *
 * <p>Singleton-container pattern: the container is started once per test JVM (static initializer)
 * and shared by every subclass. It is deliberately NOT managed by {@code @Testcontainers}/{@code @Container},
 * which would stop it after the first test class, while Spring's cached application context
 * would still point at it. Testcontainers' Ryuk sidecar removes the container when the JVM exits.
 * {@link ServiceConnection} points Spring's DataSource at it, so no URL/credentials wiring is needed.
 */
public abstract class PostgresIntegrationTest {

    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    static {
        POSTGRES.start();
    }
}
