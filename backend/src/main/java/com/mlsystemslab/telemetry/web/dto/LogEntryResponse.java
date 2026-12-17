/*
 * WHAT THIS FILE IS FOR
 * One log line in the body of GET /api/experiments/{id}/logs:
 *   {"seq": 121, "ts": "...", "level": "INFO", "logger": "...", "message": "...", "fields": {}}
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   LogService maps each ExperimentLog entity to one of these -> inside LogPageResponse.items.
 *
 * ON THE FRONTEND
 *   Milestone 4: one row of the live log panel (time, coloured level, logger, message; fields
 *   expandable).
 */
package com.mlsystemslab.telemetry.web.dto;

import java.time.Instant;
import java.util.Map;

import com.mlsystemslab.telemetry.domain.LogLevel;

// Output-only record, so primitives (long seq) are safe here.
public record LogEntryResponse(long seq, Instant ts, LogLevel level, String logger, String message,
        Map<String, Object> fields) {
}
