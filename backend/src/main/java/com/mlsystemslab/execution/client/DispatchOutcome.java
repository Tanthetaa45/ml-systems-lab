/*
 * WHAT THIS FILE IS FOR
 * Turns the worker's HTTP status for POST /v1/runs into a meaning (protocol section 1). 409 counts as
 * ACCEPTED: a resent request for a run the worker already has is harmless.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * WorkerClient.dispatch -> DispatchOutcome -> ExperimentScheduler decides: keep the claim, release it, or fail.
 *
 * ON THE FRONTEND
 * A rejected dispatch shows as FAILED with INVALID_CONFIG or DISPATCH_REJECTED.
 */
package com.mlsystemslab.execution.client;

public enum DispatchOutcome {
    ACCEPTED,
    INVALID_CONFIG,
    UNKNOWN_MODULE,
    NO_FREE_SLOT;

    static DispatchOutcome fromStatus(int status) {
        return switch (status) {
            case 202, 409 -> ACCEPTED;
            case 400, 422 -> INVALID_CONFIG;
            case 404 -> UNKNOWN_MODULE;
            case 503 -> NO_FREE_SLOT;
            default -> throw new IllegalStateException("Unexpected worker status " + status + " for POST /v1/runs");
        };
    }
}