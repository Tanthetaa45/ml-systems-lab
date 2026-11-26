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
@Validated
@ConfigurationProperties(prefix = "mlsl.worker")
public record WorkerProperties(
        @NotNull URI baseUrl,
        @NotBlank String sharedSecret,
        @NotNull Duration connectTimeout,
        @NotNull Duration readTimeout) {
}
