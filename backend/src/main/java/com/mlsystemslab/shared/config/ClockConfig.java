/*
 * WHAT THIS FILE IS FOR
 * Provides ONE shared java.time.Clock for the whole backend. Any class that needs "the current time"
 * asks Spring for this Clock in its constructor instead of calling Instant.now() directly.
 *
 * WHY
 * Time hidden inside code (Instant.now()) cannot be controlled in tests. With an injected Clock, a
 * test can pass Clock.fixed(...) and check "experiment FAILED after 30 s without a heartbeat"
 * instantly, without actually waiting 30 seconds.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentService / Scheduler / Watchdog (constructor) <- Clock bean (this file)
 *   -> Instant.now(clock) -> passed into Experiment.submit(now), requestCancel(now), ...
 *   -> stored in timestamp columns (queued_at, started_at, completed_at, ...)
 *
 * ON THE FRONTEND
 *   Every timestamp the UI shows ("Queued 10:15:30", durations, the status timeline) was produced
 *   from this clock. It is UTC; the browser converts it to local time for display.
 */
package com.mlsystemslab.shared.config;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The single source of "now" for the whole backend. Domain code asks for a {@link Clock}
 * instead of calling {@code Instant.now()}, so tests can substitute {@code Clock.fixed(...)}.
 */
// @Configuration: a class whose @Bean methods produce objects that Spring manages and injects.
@Configuration
public class ClockConfig {

    // @Bean: Spring calls this once at startup and keeps the returned Clock as a shared bean.
    // Package-private (no "public") is enough: only Spring calls it.
    @Bean
    Clock clock() {
        return Clock.systemUTC(); // real wall-clock time, always in UTC (no time-zone surprises)
    }
}
