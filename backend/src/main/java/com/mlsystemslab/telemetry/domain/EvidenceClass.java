/*
 * WHAT THIS FILE IS FOR
 * Says HOW every metric value was obtained. It is the project's "measurement honesty" rule in code:
 * a simulated number must never be mistaken for a measured one, and our laptop CPU timings must
 * never be read as if they were the paper's GPU results.
 * The 5 names must match the evidence_class CHECK list on experiment_metrics in V1.
 * Details: docs/architecture/measurement-taxonomy.md
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Python research code records a metric with an evidence class (worker, Milestone 2b/3)
 *   -> worker sends {"type":"metric", ..., "evidenceClass":"SIMULATED"} to the backend
 *   -> ingestion stores it in experiment_metrics.evidence_class (NOT NULL: every metric must declare one)
 *   -> GET /api/experiments/{id}/metrics returns it with each value.
 *
 * ON THE FRONTEND (Milestone 4)
 *   A small coloured badge next to every metric and chart series (EvidenceBadge.tsx), e.g.
 *   "SIMULATED" or "MEASURED · CPU", and charts never mix PAPER_REPORTED values with ours on one axis.
 */
package com.mlsystemslab.telemetry.domain;

/** How a metric value was obtained. See docs/architecture/measurement-taxonomy.md. */
public enum EvidenceClass {
    MEASURED_CPU,    // timed on this machine's CPU
    MEASURED_MPS,    // timed on the Apple GPU via PyTorch MPS
    SIMULATED,       // produced by our simulator (deterministic given the seed)
    ANALYTICAL,      // computed from a formula / cost model
    PAPER_REPORTED   // copied from the paper, for reference only
}
