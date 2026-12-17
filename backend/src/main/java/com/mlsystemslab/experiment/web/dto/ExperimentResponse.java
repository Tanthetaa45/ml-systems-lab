/*
 * WHAT THIS FILE IS FOR
 * EVERYTHING about one experiment. Returned by GET /api/experiments/{id} and also by create,
 * submit, cancel and rerun, so the frontend can refresh the page from any of those responses.
 * Follows the JSON in docs/api/rest-api.md field for field.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentService.toResponse(experiment) builds it -> controller returns it -> JSON.
 *   Only ever WRITTEN to JSON (never read from it), so primitives like long/boolean are safe here.
 *
 * ON THE FRONTEND
 *   Milestone 4: the whole experiment detail page: header + status badge, config, workload,
 *   seed / device, git info, failure box, and the status timeline.
 */
package com.mlsystemslab.experiment.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.mlsystemslab.experiment.domain.ExperimentStatus;
import com.mlsystemslab.experiment.domain.FailureReason;

public record ExperimentResponse(
        UUID id,
        String name,
        ExperimentStatus status,
        PaperRef paper,                    // null for diagnostics modules
        ImplementationRef implementation,
        Map<String, Object> config,
        String configSha256,               // 64 hex chars from ConfigHasher
        Map<String, Object> workload,      // the SNAPSHOT {"generator", "params"}: what actually ran
        long seed,
        String device,
        String gitCommit,                  // filled by the worker when the run starts (Milestone 2b)
        Boolean gitDirty,                  // null until known
        Map<String, Object> environment,   // worker's runtime info (Python, library versions, ...)
        UUID rerunOfId,                    // the original experiment if this is a rerun, else null
        boolean cancelRequested,           // true -> UI shows "Cancelling..."
        Failure failure,                   // null unless status is FAILED
        Timestamps timestamps,
        List<Transition> transitions) {    // the status timeline, oldest first

    // Each nested record becomes a nested JSON object, e.g. "paper": {"slug": ..., "shortName": ...}.
    public record PaperRef(String slug, String shortName) {
    }

    public record ImplementationRef(UUID id, String moduleKey, String version) {
    }

    public record Failure(FailureReason reason, String message) {
    }

    public record Timestamps(Instant createdAt, Instant queuedAt, Instant startedAt, Instant completedAt) {
    }

    // from is null for the very first transition (creation). Names match the API spec's timeline.
    public record Transition(ExperimentStatus from, ExperimentStatus to, Instant at, String reason) {
    }
}
