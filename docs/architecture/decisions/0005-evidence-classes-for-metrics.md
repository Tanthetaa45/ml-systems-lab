# ADR-0005: Every metric carries an evidence class
**Status:** Accepted · **Date:** 2026-11-26

**Decision.** `evidence_class` is a NOT NULL column on every metric, set by the code that produces it.
Values: `MEASURED_CPU`, `MEASURED_MPS`, `SIMULATED`, `ANALYTICAL`, `PAPER_REPORTED`.

**Why.** We study GPU systems on a laptop. Without provenance on every number, a chart can silently imply
that a CPU simulation reproduced an A100 result. See `docs/architecture/measurement-taxonomy.md`.
