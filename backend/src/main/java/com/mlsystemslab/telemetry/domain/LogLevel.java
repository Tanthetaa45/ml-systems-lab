/*
 * WHAT THIS FILE IS FOR
 * The severity of one log line produced by an experiment run. The 4 names must match the level
 * CHECK list on experiment_logs in V1.
 *
 * WHY "WARNING" AND NOT "WARN"
 * The worker is Python, and Python's logging module calls this level "WARNING". The worker sends
 * the level text unchanged, and ingestion will do LogLevel.valueOf("WARNING"); with "WARN" that
 * call would throw.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Python research code: logger.warning("...") -> worker JSON log line {"level":"WARNING", ...}
 *   -> event {"type":"log", ...} to the backend (Milestone 2b) -> experiment_logs.level
 *   -> GET /api/experiments/{id}/logs?level=WARNING filters by it.
 *
 * ON THE FRONTEND (Milestone 4)
 *   The live log tail on the experiment page: each line coloured by level (grey DEBUG, default INFO,
 *   yellow WARNING, red ERROR), plus a level filter dropdown.
 */
package com.mlsystemslab.telemetry.domain;

/** Mirrors Python logging level names, which the worker sends verbatim. */
public enum LogLevel {
    DEBUG, INFO, WARNING, ERROR // least to most severe
}
