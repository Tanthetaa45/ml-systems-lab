/*
 * WHAT THIS FILE IS FOR
 * The backend's "smoke test": does the whole application start against a real database, and is
 * configuration bound correctly? If a migration has an error, an entity doesn't match its table, or
 * a bean can't be created, contextLoads() fails, so this catches most wiring mistakes early.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ./gradlew build / test (locally via `make backend-test`, and in GitHub Actions CI)
 *   -> PostgresIntegrationTest starts Postgres -> @SpringBootTest starts the full app against it
 *   -> the two tests below run.
 *
 * ON THE FRONTEND
 *   Nothing: test only.
 */
package com.mlsystemslab;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.mlsystemslab.execution.client.WorkerProperties;
import com.mlsystemslab.support.PostgresIntegrationTest;

// @SpringBootTest: start the REAL application (all beans, Flyway, Hibernate) for these tests.
// extends PostgresIntegrationTest: ...connected to a throwaway Postgres in Docker.
@SpringBootTest
class MlSystemsLabApplicationTests extends PostgresIntegrationTest {

    // Field injection is acceptable in tests: Spring fills it with the bound configuration record.
    @Autowired
    private WorkerProperties workerProperties;

    @Test
    void contextLoads() {
        // Passing means: every bean was created, Flyway ran, and the DataSource reached Postgres.
    }

    // Checks that application.yml's mlsl.worker.* values were converted to the right Java types
    // ("2s" -> Duration.ofSeconds(2), URL text -> URI). Uses the yml defaults (no .env in tests).
    @Test
    void workerPropertiesAreBoundFromApplicationYml() {
        assertThat(workerProperties.baseUrl()).isEqualTo(URI.create("http://localhost:8000"));
        assertThat(workerProperties.sharedSecret()).isNotBlank();
        assertThat(workerProperties.connectTimeout()).isEqualTo(Duration.ofSeconds(2));
        assertThat(workerProperties.readTimeout()).isEqualTo(Duration.ofSeconds(10));
    }
}
