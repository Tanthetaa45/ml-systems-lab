/*
 * WHAT THIS FILE IS FOR
 * Unit tests for WorkerClient against a fake worker: the JDK's built-in HttpServer on a random
 * port, serving canned JSON. No Spring context, no Python worker needed.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Proves the HTTP contract of worker-protocol.md from the backend side: JSON maps onto the DTO
 *   records, the X-Worker-Token header is sent, and an unreachable worker becomes
 *   WorkerUnavailableException (which the sync service and, later, the scheduler rely on).
 *
 * ON THE FRONTEND
 *   Nothing; test code.
 */
package com.mlsystemslab.execution.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import com.mlsystemslab.execution.client.dto.WorkerHealthResponse;
import com.mlsystemslab.execution.client.dto.WorkerModuleDescriptor;
import com.mlsystemslab.shared.config.WorkerClientConfig;

class WorkerClientTest {

    private static final String SECRET = "test-secret";

    private HttpServer server;
    private final AtomicReference<String> receivedToken = new AtomicReference<>();
    private final AtomicReference<String> receivedUpgrade = new AtomicReference<>();

    @BeforeEach
    void startFakeWorker() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0); // port 0 = any free port
        respond("/v1/health", """
                {"status":"UP","workerVersion":"0.1.0","gitCommit":"abc","maxConcurrentRuns":1,
                 "activeRuns":0,"availableSlots":1,"devices":["cpu","mps"]}""");
        respond("/v1/modules", """
                [{"moduleKey":"diagnostics.dummy","version":"0.1.0","paperSlug":null,"name":"Dummy",
                  "description":"test module","supportedDevices":["cpu"],
                  "configSchema":{"type":"object","properties":{"steps":{"type":"integer"}}}}]""");
        server.start();
    }

    @AfterEach
    void stopFakeWorker() {
        server.stop(0);
    }

    @Test
    void readsHealthAndSendsTheSharedSecret() {
        WorkerHealthResponse health = clientFor(server.getAddress().getPort()).health();

        assertThat(health.isUp()).isTrue();
        assertThat(health.workerVersion()).isEqualTo("0.1.0");
        assertThat(health.devices()).containsExactly("cpu", "mps");
        assertThat(receivedToken.get()).isEqualTo(SECRET);
    }

    @Test
    void readsModuleDescriptors() {
        List<WorkerModuleDescriptor> modules = clientFor(server.getAddress().getPort()).listModules();

        assertThat(modules).singleElement().satisfies(module -> {
            assertThat(module.moduleKey()).isEqualTo("diagnostics.dummy");
            assertThat(module.belongsToPaper()).isFalse();
            assertThat(module.configSchema()).containsKey("properties");
        });
    }

    @Test
    void unreachableWorkerBecomesWorkerUnavailable() {
        int closedPort = server.getAddress().getPort();
        server.stop(0); // nothing listens there any more -> connection refused

        assertThatThrownBy(() -> clientFor(closedPort).health())
                .isInstanceOf(WorkerUnavailableException.class)
                .hasMessageContaining("GET /v1/health");
    }

    // Regression: by default the JDK client offers an HTTP/2 upgrade, and uvicorn then loses the body of
    // a POST, so every dispatch was rejected.
    @Test
    void neverOffersAnHttp2Upgrade() {
        clientFor(server.getAddress().getPort()).health();

        assertThat(receivedUpgrade.get()).isNull();
    }

    private void respond(String path, String json) {
        server.createContext(path, exchange -> {
            receivedToken.set(exchange.getRequestHeaders().getFirst(WorkerClientConfig.TOKEN_HEADER));
            receivedUpgrade.set(exchange.getRequestHeaders().getFirst("Upgrade"));
            byte[] body = json.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
    }

    private static WorkerClient clientFor(int port) {
        WorkerProperties properties = new WorkerProperties(URI.create("http://127.0.0.1:" + port), SECRET,
                Duration.ofSeconds(1), Duration.ofSeconds(2));
        RestClient restClient = new WorkerClientConfig().workerRestClient(RestClient.builder(), properties);
        return new WorkerClient(restClient);
    }
}
