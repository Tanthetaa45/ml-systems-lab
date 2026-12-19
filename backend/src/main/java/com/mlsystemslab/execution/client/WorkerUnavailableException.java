/*
 * WHAT THIS FILE IS FOR
 * The single exception meaning "the backend could not talk to the worker": connection refused,
 * timeout, or an HTTP error reply. Callers handle one type instead of Spring's many.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Thrown by WorkerClient.call(). Caught by ImplementationSyncService (logs a warning, retries at
 *   the next interval). In Step 3 the scheduler turns it into FAILED / WORKER_UNAVAILABLE.
 *
 * ON THE FRONTEND
 *   Not directly; from Step 3 it shows up as the failure reason "Worker unavailable".
 */
package com.mlsystemslab.execution.client;

// Unchecked: a down worker is an expected runtime condition, not something every caller must declare.
public class WorkerUnavailableException extends RuntimeException {

    // operation names the call (e.g. "GET /v1/modules"); cause keeps the real reason in the stack trace.
    public WorkerUnavailableException(String operation, Throwable cause) {
        super("Worker unavailable during " + operation + ": " + cause.getMessage(), cause);
    }
}
