/*
 * WHAT THIS FILE IS FOR
 * WHY an experiment ended in FAILED. Exactly one of these is stored in experiments.failure_reason
 * whenever status = 'FAILED' (the database CHECK "FAILED <=> failure_reason" enforces it).
 * The 9 names must match the failure_reason CHECK list in V1__init_schema.sql.
 *
 * WHERE IT SITS IN THE WORKFLOW (who chooses which reason, mostly Milestone 2b)
 *   Event ingestion (worker reports run.failed)  -> MODULE_ERROR, CHILD_CRASHED, OUT_OF_MEMORY
 *   Scheduler (worker rejects the dispatch)      -> INVALID_CONFIG (HTTP 400), DISPATCH_REJECTED (404),
 *                                                   WORKER_UNAVAILABLE (cannot connect)
 *   Watchdog (time-based checks)                 -> DISPATCH_TIMEOUT, HEARTBEAT_TIMEOUT
 *   Our own bugs                                 -> INTERNAL_ERROR
 *   All of them go through Experiment.fail(reason, message, now).
 *
 * ON THE FRONTEND (Milestone 4)
 *   The red failure box on the experiment detail page: "MODULE_ERROR: <message>", and
 *   "failure": {"reason": "...", "message": "..."} in the API response.
 */
package com.mlsystemslab.experiment.domain;

/** Why an experiment FAILED. Values must match the failure_reason CHECK in V1. */
public enum FailureReason{
    MODULE_ERROR,        // research code raised an exception
    INVALID_CONFIG,      // worker rejected the config (HTTP 400)
    WORKER_UNAVAILABLE,  // worker could not be reached
    DISPATCH_REJECTED,   // worker said unknown module/version (HTTP 404)
    DISPATCH_TIMEOUT,    // dispatched but never started
    HEARTBEAT_TIMEOUT,   // started, then went silent
    CHILD_CRASHED,       // child process died (e.g. kill -9)
    OUT_OF_MEMORY,       // child exceeded memory
    INTERNAL_ERROR       // bug on our side
}
