package com.mlsystemslab;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.mlsystemslab.execution.client.WorkerProperties;
import com.mlsystemslab.support.PostgresIntegrationTest;

@SpringBootTest
class MlSystemsLabApplicationTests extends PostgresIntegrationTest {

    @Autowired
    private WorkerProperties workerProperties;

    @Test
    void contextLoads() {
        // Passing means: every bean was created, Flyway ran, and the DataSource reached Postgres.
    }

    @Test
    void workerPropertiesAreBoundFromApplicationYml() {
        assertThat(workerProperties.baseUrl()).isEqualTo(URI.create("http://localhost:8000"));
        assertThat(workerProperties.sharedSecret()).isNotBlank();
        assertThat(workerProperties.connectTimeout()).isEqualTo(Duration.ofSeconds(2));
        assertThat(workerProperties.readTimeout()).isEqualTo(Duration.ofSeconds(10));
    }
}
