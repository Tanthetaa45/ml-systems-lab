/*
 * WHAT THIS FILE IS FOR
 * Typed mlsl.execution.* settings: whether the timers run, how often, and the two timeouts.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Bound at start-up (@ConfigurationPropertiesScan); read by ExperimentScheduler and ExperimentWatchdog.
 * Integration tests set enabled=false and call tick()/sweep() themselves.
 *
 * ON THE FRONTEND
 * Indirectly: how quickly a queued run starts and how long before a silent run turns red.
 */
package com.mlsystemslab.execution.scheduling;

import java.time.Duration;

import jakarta.validation.constraints.NotNull;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "mlsl.execution")
public record SchedulingProperties(
        boolean enabled,                     // false = timers do nothing (tests)
        @NotNull Duration pollInterval,      // how often scheduler and watchdog run
        @NotNull Duration dispatchTimeout,   // sent but no run.started -> DISPATCH_TIMEOUT
        @NotNull Duration heartbeatTimeout) { // running but no event -> HEARTBEAT_TIMEOUT
}
