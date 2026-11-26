package com.mlsystemslab.shared.config;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The single source of "now" for the whole backend. Domain code asks for a {@link Clock}
 * instead of calling {@code Instant.now()}, so tests can substitute {@code Clock.fixed(...)}.
 */
@Configuration
public class ClockConfig {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
