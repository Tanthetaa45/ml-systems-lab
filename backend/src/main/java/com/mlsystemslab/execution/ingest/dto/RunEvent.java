/*
 * WHAT THIS FILE IS FOR
 * One event pushed by the worker: {seq, type, ts, data}. Validation rejects broken events with a 400 before
 * anything is written. text/number/map read typed values out of data, so callers never cast the raw map.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Worker EventForwarder -> POST /internal/v1/runs/{id}/events -> RunEventBatch -> RunEventIngestionService.
 *
 * ON THE FRONTEND
 * Nothing directly; every log line, metric point and status change the UI shows started life as one of these.
 */
package com.mlsystemslab.execution.ingest.dto;

import java.time.Instant;
import java.util.Map;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record RunEvent(
        @Positive long seq,
        @NotBlank String type,
        @NotNull Instant ts,
        Map<String, Object> data) {

    public RunEvent {
        data = data == null ? Map.of() : data;
    }

    public String text(String key) {
        Object value = data.get(key);
        return value == null ? null : value.toString();
    }

    public Number number(String key) {
        return data.get(key) instanceof Number n ? n : null;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> map(String key) {
        return data.get(key) instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
    }
}
