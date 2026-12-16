/*
 * WHAT THIS FILE IS FOR
 * ONE ROW of GET /api/experiments. Deliberately small: a list doesn't need config, workload or the
 * transition timeline (those are in ExperimentResponse, for the detail page).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentService.list() -> repository page of Experiment entities -> toSummary() per row
 *   -> PageResponse<ExperimentSummaryResponse> -> JSON.
 *
 * ON THE FRONTEND
 *   Milestone 4: a row of the experiments table:
 *     Name │ Paper │ Module v0.1.0 │ ● Running │ Started │ 0:41
 */
package com.mlsystemslab.experiment.web.dto;

import java.time.Instant;
import java.util.UUID;

import com.mlsystemslab.experiment.domain.ExperimentStatus;

public record ExperimentSummaryResponse(
        UUID id,
        String name,
        String paperSlug,         // null for diagnostics modules (they have no paper)
        String moduleKey,         // e.g. "pa.bm"
        String moduleVersion,     // e.g. "0.1.0"
        ExperimentStatus status,  // written as its name: "QUEUED", "RUNNING", ...
        Instant createdAt,        // Instants are written as ISO-8601 UTC: "2026-11-28T05:23:59.16Z"
        Instant startedAt,
        Instant completedAt,
        Long durationMs) {        // Long (nullable): null before start, time so far while running
}
