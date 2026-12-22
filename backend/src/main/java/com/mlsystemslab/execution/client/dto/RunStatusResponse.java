/*
 * WHAT THIS FILE IS FOR
 * The worker's answer to GET /v1/runs/{id}: state, pid, lastSeq, exitCode.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * ExperimentWatchdog asks it before failing a dispatch that never started (reconciliation).
 *
 * ON THE FRONTEND
 * Nothing directly.
 */
package com.mlsystemslab.execution.client.dto;

import java.util.UUID;

public record RunStatusResponse(UUID experimentId, String state, Long pid, long lastSeq, Integer exitCode) {
    public boolean isActive() {
        return "RUNNING".equals(state);
    }
}