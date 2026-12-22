"""The contract between the worker infrastructure and research code.

WHAT THIS FILE IS FOR
    ``ExperimentModule``: the base class every research module extends (PagedAttention, ZeRO, Orca,
    TVM, FlexGen, and the diagnostics dummy). One subclass = one runnable module with a key, a
    version, a Pydantic config model and a ``run()`` method.
    ``ExperimentContext``: everything a run is handed (ids, seed, seeded RNG, device, workload,
    artifact folder, metrics, log, heartbeat). Modules never print, touch HTTP or choose their own
    seed; that is what makes runs reproducible.

WHERE IT SITS IN THE WORKFLOW
    registry.py lists module classes -> GET /v1/modules describes them -> (Step 3) the child process
    builds an ExperimentContext, validates the config, and calls module.run(config, ctx); every
    ctx.log / ctx.metrics / ctx.heartbeat call becomes an event on its way to the backend.

ON THE FRONTEND
    Each module appears as an "implementation" of a paper; its config model becomes the New
    Experiment form (Milestone 4).
"""

from abc import ABC, abstractmethod
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any, ClassVar, Literal
from uuid import UUID

import numpy as np
from pydantic import BaseModel

from mlsl_worker.artifacts.writer import ArtifactWriter
from mlsl_worker.metrics.recorder import EmitFn, MetricRecorder

# Same four levels as the Java LogLevel enum (and the experiment_logs CHECK constraint).
type LogLevel = Literal["DEBUG", "INFO", "WARNING", "ERROR"]


# frozen: a module can't change its own context; slots: smaller and faster attribute access.
@dataclass(frozen=True, slots=True)
class ExperimentContext:
    experiment_id: UUID
    seed: int
    device: str  # the device actually used ("cpu" / "mps")
    workload: Mapping[str, Any]  # the workload snapshot {generator, params}
    rng: np.random.Generator  # seeded from `seed`: the ONLY randomness a module may use
    artifact_dir: Path  # <ARTIFACT_ROOT>/<experiment-id>/
    metrics: MetricRecorder
    artifacts: ArtifactWriter  # ctx.artifacts.write_csv(...): save a file with this run
    emit: EmitFn

    # ctx.log("allocated", level="INFO", blocks=512) -> a "log" event; extra kwargs become `fields`.
    def log(
        self, message: str, *, level: LogLevel = "INFO", logger: str = "module", **fields: Any
    ) -> None:
        self.emit("log", {"level": level, "logger": logger, "message": message, "fields": fields})

    # "Still alive", optionally with progress 0..1 (clamped). The watchdog fails runs that go quiet.
    def heartbeat(self, progress: float | None = None) -> None:
        if progress is not None:
            progress = min(max(progress, 0.0), 1.0)
        self.emit("run.heartbeat", {"progress": progress})


# Python 3.12 generics: C is "some Pydantic config model", so a subclass's run() gets its own type.
class ExperimentModule[C: BaseModel](ABC):
    # ClassVar: these belong to the class, so the registry can read them without an instance.
    key: ClassVar[str]  # e.g. "paged_attention.block_manager"
    version: ClassVar[str]  # bump when behaviour changes: a new version = a new implementations row
    name: ClassVar[str]
    description: ClassVar[str]
    paper_slug: ClassVar[str | None] = None  # None = diagnostics (implementations.paper_id NULL)
    supported_devices: ClassVar[tuple[str, ...]] = ("cpu",)
    config_model: type[C]  # validates the config and produces the JSON Schema

    @abstractmethod
    def run(self, config: C, ctx: ExperimentContext) -> None: ...
