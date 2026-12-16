"""``MetricRecorder``: the only way a module reports a metric.

WHAT THIS FILE IS FOR
    Turns ``ctx.metrics.scalar(...)`` / ``ctx.metrics.series(...)`` calls into "metric" events with
    exactly the fields of docs/api/worker-protocol.md §2, after checking them against the database's
    limits. A bad metric fails inside the module with a clear message, not later in the backend.

WHERE IT SITS IN THE WORKFLOW
    module.run() -> ctx.metrics.series("kv.utilization", step, 0.82, ...) -> emit("metric", {...})
    -> (Step 3) child writes it as NDJSON -> supervisor assigns seq -> POST to the backend
    -> experiment_metrics row (step NULL = summary scalar, step set = one point of a chart line).
    In unit tests, emit just appends to a list, so no processes are needed.

ON THE FRONTEND
    Scalars become the summary cards; series become the metric charts (Milestone 4).
"""

import math
from collections.abc import Callable, Mapping
from typing import Any

from mlsl_worker.metrics.evidence import EvidenceClass

# "Where events go": (event type, data) -> nothing. The recorder doesn't care if it's a pipe or a
# list.
type EmitFn = Callable[[str, dict[str, Any]], None]

# Mirror the DB columns: name varchar(128), unit varchar(32) NOT NULL.
MAX_NAME_LENGTH = 128
MAX_UNIT_LENGTH = 32


class MetricRecorder:
    def __init__(self, emit: EmitFn) -> None:
        self._emit = emit

    # A single summary value (step = None). The "*" makes unit/evidence keyword-only so they can't
    # be swapped by accident.
    def scalar(
        self,
        name: str,
        value: float,
        *,
        unit: str,
        evidence: EvidenceClass,
        tags: Mapping[str, Any] | None = None,
    ) -> None:
        self._record(name, value, unit, evidence, None, tags)

    # One point of a time series; points with the same name/unit/evidence/tags form one chart line.
    def series(
        self,
        name: str,
        step: int,
        value: float,
        *,
        unit: str,
        evidence: EvidenceClass,
        tags: Mapping[str, Any] | None = None,
    ) -> None:
        if step < 0:
            raise ValueError(f"step must be >= 0, got {step}")
        self._record(name, value, unit, evidence, step, tags)

    def _record(
        self,
        name: str,
        value: float,
        unit: str,
        evidence: EvidenceClass,
        step: int | None,
        tags: Mapping[str, Any] | None,
    ) -> None:
        if not name or len(name) > MAX_NAME_LENGTH:
            raise ValueError(f"metric name must be 1..{MAX_NAME_LENGTH} characters: {name!r}")
        if not unit or len(unit) > MAX_UNIT_LENGTH:
            raise ValueError(f"unit must be 1..{MAX_UNIT_LENGTH} characters: {unit!r}")
        # NaN and infinity can't be represented in JSON, and would poison every average anyway.
        if not math.isfinite(value):
            raise ValueError(f"metric {name!r} has a non-finite value: {value}")
        # camelCase keys: this dict goes onto the wire as-is.
        self._emit(
            "metric",
            {
                "name": name,
                "value": float(value),
                "unit": unit,
                "evidenceClass": evidence.value,
                "step": step,
                "tags": dict(tags or {}),  # copy, so later changes by the caller don't leak in
            },
        )
