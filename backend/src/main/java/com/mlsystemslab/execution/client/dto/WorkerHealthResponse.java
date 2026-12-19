/*
 * WHAT THIS FILE IS FOR
 * The Java half of the worker's GET /v1/health reply (docs/api/worker-protocol.md section 1). The
 * Python half is HealthResponse in worker/src/mlsl_worker/app/routes/health.py; field names match
 * the worker's camelCase JSON, so Jackson maps them with no annotations.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   WorkerClient.health() -> this record -> (Step 3) ExperimentScheduler checks isUp() and
 *   availableSlots before dispatching a QUEUED experiment.
 *
 * ON THE FRONTEND
 *   Nothing yet; a later milestone can surface worker status next to the backend/database status.
 */
package com.mlsystemslab.execution.client.dto;

import java.util.List;

public record WorkerHealthResponse(
        String status,            // "UP" when the worker can accept runs
        String workerVersion,     // mlsl_worker package version, e.g. "0.1.0"
        String gitCommit,         // commit the worker runs, or "unknown"
        int maxConcurrentRuns,    // capacity configured on the worker
        int activeRuns,           // runs executing right now
        int availableSlots,       // maxConcurrentRuns - activeRuns
        List<String> devices) {   // e.g. ["cpu", "mps"]

    // Keeps the "UP" string inside the record, so callers never compare status strings themselves.
    public boolean isUp() {
        return "UP".equals(status);
    }
}
