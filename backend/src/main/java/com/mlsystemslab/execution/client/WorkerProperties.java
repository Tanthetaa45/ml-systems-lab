/*
 * WHAT THIS FILE IS FOR
 * A typed, validated view of the worker settings in application.yml:
 *     mlsl:
 *       worker:
 *         base-url: ${WORKER_BASE_URL:http://localhost:8000}
 *         shared-secret: ${WORKER_SHARED_SECRET:...}
 *         connect-timeout: 2s
 *         read-timeout: 10s
 * Spring reads those values (from .env / environment variables / defaults), converts them to Java
 * types ("2s" -> Duration, URL text -> URI) and checks them when the app starts.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   .env -> environment variables -> application.yml placeholders -> this record (startup)
 *   -> (Milestone 2b) WorkerClientConfig builds the HTTP client to the Python worker with this base URL,
 *      timeouts, and the X-Worker-Token header (= sharedSecret).
 *   If validation fails (e.g. WORKER_SHARED_SECRET=""), the backend refuses to start with
 *   "APPLICATION FAILED TO START ... must not be blank" instead of failing later on the first request.
 *
 * ON THE FRONTEND
 *   Not visible directly. Indirectly: if the worker URL/secret is wrong, experiments will fail to
 *   dispatch (Milestone 2b) and show FAILED with reason WORKER_UNAVAILABLE.
 */
package com.mlsystemslab.execution.client;

import java.net.URI;
import java.time.Duration;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Typed view of {@code mlsl.worker.*} in application.yml. Validated at startup: a blank
 * shared secret or missing URL stops the application instead of failing on the first request.
 */
// @Validated: run the Bean Validation annotations below when the record is created at startup.
// @ConfigurationProperties(prefix = "mlsl.worker"): bind every key under mlsl.worker.* to a component
//   with the matching name (base-url -> baseUrl, shared-secret -> sharedSecret, ...).
// It is a record: immutable, values fixed once at startup.
@Validated
@ConfigurationProperties(prefix = "mlsl.worker")
public record WorkerProperties(
        @NotNull URI baseUrl,               // where the worker listens, e.g. http://localhost:8000
        @NotBlank String sharedSecret,      // sent as X-Worker-Token in both directions; must not be empty
        @NotNull Duration connectTimeout,   // max time to open a TCP connection to the worker
        @NotNull Duration readTimeout) {    // max time to wait for the worker's HTTP response
}
