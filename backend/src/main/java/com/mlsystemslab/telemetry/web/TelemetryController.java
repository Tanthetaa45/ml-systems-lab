/*
 * WHAT THIS FILE IS FOR
 * The read endpoints for a run's telemetry (docs/api/rest-api.md):
 *   GET /api/experiments/{id}/metrics?name=a&name=b&summaryOnly=true -> MetricResponse
 *   GET /api/experiments/{id}/logs?afterSeq=120&limit=500&level=WARNING -> LogPageResponse
 * The URLs extend /api/experiments/{id}, but this controller lives in the telemetry package because
 * that's the feature it serves. Thin: no logic, just parameters in and DTOs out.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Browser / curl -> this controller -> MetricService / LogService -> JSON.
 *
 * ON THE FRONTEND
 *   Milestone 4: services/api/metrics.ts and logs.ts call these for the charts and the log panel.
 */
package com.mlsystemslab.telemetry.web;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mlsystemslab.telemetry.domain.LogLevel;
import com.mlsystemslab.telemetry.service.LogService;
import com.mlsystemslab.telemetry.service.MetricService;
import com.mlsystemslab.telemetry.web.dto.LogPageResponse;
import com.mlsystemslab.telemetry.web.dto.MetricResponse;

// {id} is in the class-level path; each method reads it with @PathVariable.
@RestController
@RequestMapping("/api/experiments/{id}")
public class TelemetryController {

    private final MetricService metricService;
    private final LogService logService;

    public TelemetryController(MetricService metricService, LogService logService) {
        this.metricService = metricService;
        this.logService = logService;
    }

    // ?name=a&name=b arrives as ["a", "b"]. The URL says "name" but the variable is "names", so the
    // mapping is spelled out. boolean is fine here: query params aren't JSON (the Jackson 3
    // primitive rule behind Boolean draft doesn't apply).
    @GetMapping("/metrics")
    MetricResponse metrics(@PathVariable UUID id,
            @RequestParam(name = "name", required = false) List<String> names,
            @RequestParam(defaultValue = "false") boolean summaryOnly) {
        return metricService.getMetrics(id, names, summaryOnly);
    }

    // afterSeq optional (null = from the start); limit defaults to 500 (1..1000 checked in the
    // service); ?level=LOUD can't convert to the enum -> automatic 400 from Spring.
    @GetMapping("/logs")
    LogPageResponse logs(@PathVariable UUID id,
            @RequestParam(required = false) Long afterSeq,
            @RequestParam(defaultValue = "500") int limit,
            @RequestParam(required = false) LogLevel level) {
        return logService.tail(id, afterSeq, limit, level);
    }
}
