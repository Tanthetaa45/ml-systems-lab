"""``diagnostics.dummy``: a fake experiment whose behaviour you fully control.

WHAT THIS FILE IS FOR
    Debugging the pipeline with a module that can do exactly what you ask: run N steps, emit a
    metric and a heartbeat per step, and on demand raise an error, crash the process, or hang.
    Each option maps to a Milestone 2b exit criterion:
        defaults           -> COMPLETED
        fail_at_step       -> FAILED / MODULE_ERROR
        crash_at_step      -> FAILED / CHILD_CRASHED   (os._exit: no cleanup, like a segfault)
        hang_at_step       -> FAILED / HEARTBEAT_TIMEOUT (via the backend watchdog)
        large step_seconds -> time to press Cancel     -> CANCELLED mid-run

WHERE IT SITS IN THE WORKFLOW
    Registered in execution/registry.py -> listed by GET /v1/modules -> synced into the backend's
    implementations table (Step 2) -> runnable as an experiment end to end (Steps 3-4).

ON THE FRONTEND
    Shows up as the "Dummy experiment" implementation (no paper); its config fields become
    form inputs.
"""

import os
import time

from pydantic import BaseModel, ConfigDict, Field

from mlsl_worker.execution.module import ExperimentContext, ExperimentModule
from mlsl_worker.metrics.evidence import EvidenceClass


class DummyConfig(BaseModel):
    # forbid: {"stpes": 5} is rejected instead of silently ignored.
    model_config = ConfigDict(extra="forbid")

    # Field(ge/le/description) both validates and ends up in the JSON Schema the UI renders.
    steps: int = Field(default=10, ge=1, le=10_000, description="Number of steps to run")
    step_seconds: float = Field(default=0.2, ge=0, le=60, description="Sleep per step")
    fail_at_step: int | None = Field(default=None, ge=0, description="Raise an error at this step")
    crash_at_step: int | None = Field(default=None, ge=0, description="Exit abruptly at this step")
    hang_at_step: int | None = Field(default=None, ge=0, description="Stop heartbeating and hang")


class DummyExperiment(ExperimentModule[DummyConfig]):
    key = "diagnostics.dummy"
    version = "0.1.0"
    name = "Dummy experiment"
    description = "Controllable pipeline test: sleeps, emits metrics, can fail, crash or hang."
    supported_devices = ("cpu", "mps")
    config_model = DummyConfig
    # paper_slug stays None: not tied to a paper.

    def run(self, config: DummyConfig, ctx: ExperimentContext) -> None:
        ctx.log("dummy run starting", steps=config.steps, step_seconds=config.step_seconds)
        values: list[float] = []
        for step in range(config.steps):
            if step == config.fail_at_step:
                raise RuntimeError(f"dummy failure requested at step {step}")
            if step == config.crash_at_step:
                os._exit(3)  # dies instantly: no exception, no finally blocks, no events
            if step == config.hang_at_step:
                ctx.log("hanging on purpose", level="WARNING", step=step)
                while True:  # no more heartbeats: only the watchdog can end this run
                    time.sleep(3600)
            time.sleep(config.step_seconds)
            value = float(ctx.rng.random())  # seeded: same seed -> same values
            values.append(value)
            ctx.metrics.series(
                "dummy.value", step, value, unit="ratio", evidence=EvidenceClass.SIMULATED
            )
            ctx.heartbeat((step + 1) / config.steps)
        mean = sum(values) / len(values)
        ctx.artifacts.write_csv("samples.csv", ["step", "value"], enumerate(values))
        ctx.metrics.scalar("dummy.mean", mean, unit="ratio", evidence=EvidenceClass.SIMULATED)
        ctx.log("dummy run finished", mean=mean)
