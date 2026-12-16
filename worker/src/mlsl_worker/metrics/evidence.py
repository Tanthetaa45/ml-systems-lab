"""How a metric value was obtained.

WHAT THIS FILE IS FOR
    An exact mirror of the Java enum telemetry/domain/EvidenceClass and of the CHECK constraint on
    experiment_metrics.evidence_class. Every metric must declare one, so a simulated number can
    never be mistaken for a measured one.

WHERE IT SITS IN THE WORKFLOW
    module -> ctx.metrics.scalar(..., evidence=EvidenceClass.SIMULATED) ->
    "evidenceClass": "SIMULATED" in the metric event -> backend parses it into the Java enum
    -> stored in Postgres.
    A value that differs by even one character is rejected by the backend/database.

ON THE FRONTEND
    The coloured evidence badge next to every metric (Milestone 4).
"""

from enum import StrEnum


# StrEnum: each member IS a str, so it serialises to JSON as its plain value.
class EvidenceClass(StrEnum):
    MEASURED_CPU = "MEASURED_CPU"  # timed on this machine's CPU
    MEASURED_MPS = "MEASURED_MPS"  # timed on the Apple GPU via PyTorch MPS
    SIMULATED = "SIMULATED"  # produced by our simulator (deterministic given the seed)
    ANALYTICAL = "ANALYTICAL"  # computed from a formula / cost model
    PAPER_REPORTED = "PAPER_REPORTED"  # copied from the paper, for reference only
