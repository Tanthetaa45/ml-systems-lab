"""Unit tests for the module registry, the dummy module and the metric recorder.

WHAT THIS FILE IS FOR
    Proves, with no processes and no HTTP, that: modules are found by key and version; configs are
    validated with every bad field reported; describe() emits a JSON Schema; the dummy emits the
    events it promises, is deterministic for a seed, and fails on request; bad metrics are
    rejected early.

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest. ``make_context`` collects events into a plain list instead of a
    pipe, which is exactly why ExperimentContext takes an ``emit`` function.

ON THE FRONTEND
    Nothing: test only.
"""

from pathlib import Path
from typing import Any
from uuid import uuid4

import numpy as np
import pytest
from pydantic import BaseModel

from mlsl_worker.artifacts.writer import ArtifactWriter
from mlsl_worker.core.errors import InvalidConfigError, UnknownModuleError
from mlsl_worker.diagnostics.dummy_experiment import DummyConfig, DummyExperiment
from mlsl_worker.execution.module import ExperimentContext, ExperimentModule
from mlsl_worker.execution.registry import ModuleRegistry
from mlsl_worker.metrics.evidence import EvidenceClass
from mlsl_worker.metrics.recorder import MetricRecorder

Event = tuple[str, dict[str, Any]]


# A real context whose events land in `events` (a list) instead of a pipe to the supervisor.
def make_context(events: list[Event], directory: Path, seed: int = 42) -> ExperimentContext:
    def emit(event_type: str, data: dict[str, Any]) -> None:
        events.append((event_type, data))

    return ExperimentContext(
        experiment_id=uuid4(),
        seed=seed,
        device="cpu",
        workload={"generator": "none", "params": {}},
        rng=np.random.default_rng(seed),
        artifact_dir=directory,
        metrics=MetricRecorder(emit),
        artifacts=ArtifactWriter(directory, emit),
        emit=emit,
    )


def test_get_returns_module_by_key_and_version() -> None:
    registry = ModuleRegistry()
    assert registry.get("diagnostics.dummy") is DummyExperiment
    assert registry.get("diagnostics.dummy", "0.1.0") is DummyExperiment


# A stale version must be rejected, not silently run with newer code.
@pytest.mark.parametrize(("key", "version"), [("nope", None), ("diagnostics.dummy", "9.9.9")])
def test_unknown_key_or_version_is_rejected(key: str, version: str | None) -> None:
    with pytest.raises(UnknownModuleError):
        ModuleRegistry().get(key, version)


def test_duplicate_keys_are_rejected() -> None:
    with pytest.raises(ValueError, match="Duplicate"):
        ModuleRegistry([DummyExperiment, DummyExperiment])


def test_validate_config_fills_defaults() -> None:
    config = ModuleRegistry().validate_config(DummyExperiment, {"steps": 3})
    assert isinstance(config, DummyConfig)
    assert config.steps == 3
    assert config.step_seconds == 0.2


# Both problems reported at once: a value out of range AND an unknown key (extra="forbid").
def test_validate_config_reports_every_bad_field() -> None:
    with pytest.raises(InvalidConfigError) as caught:
        ModuleRegistry().validate_config(DummyExperiment, {"steps": 0, "typo": 1})
    fields = {error["field"] for error in caught.value.errors}
    assert fields == {"steps", "typo"}


def test_describe_lists_modules_with_json_schema() -> None:
    [info] = ModuleRegistry().describe()  # unpacking also asserts there is exactly one
    assert info.module_key == "diagnostics.dummy"
    assert info.paper_slug is None
    assert info.config_schema["properties"]["steps"]["default"] == 10


def test_dummy_emits_one_point_and_heartbeat_per_step_then_a_summary(tmp_path: Path) -> None:
    events: list[Event] = []
    DummyExperiment().run(DummyConfig(steps=3, step_seconds=0), make_context(events, tmp_path))

    metrics = [data for kind, data in events if kind == "metric"]
    assert [m["step"] for m in metrics] == [0, 1, 2, None]  # 3 series points, then the scalar
    assert metrics[-1]["name"] == "dummy.mean"
    assert all(m["evidenceClass"] == "SIMULATED" for m in metrics)
    heartbeats = [data["progress"] for kind, data in events if kind == "run.heartbeat"]
    assert heartbeats == pytest.approx([1 / 3, 2 / 3, 1.0])


# The reproducibility promise in miniature: same seed -> same numbers; different seed -> different.
def test_dummy_is_deterministic_for_a_seed(tmp_path: Path) -> None:
    def values(seed: int) -> list[float]:
        events: list[Event] = []
        DummyExperiment().run(
            DummyConfig(steps=5, step_seconds=0), make_context(events, tmp_path, seed)
        )
        return [data["value"] for kind, data in events if kind == "metric"]

    assert values(7) == values(7)
    assert values(7) != values(8)


def test_dummy_fails_on_request(tmp_path: Path) -> None:
    events: list[Event] = []
    config = DummyConfig(steps=5, step_seconds=0, fail_at_step=2)
    with pytest.raises(RuntimeError, match="step 2"):
        DummyExperiment().run(config, make_context(events, tmp_path))
    assert len([1 for kind, _ in events if kind == "metric"]) == 2  # steps 0 and 1 got through


@pytest.mark.parametrize("value", [float("nan"), float("inf")])
def test_recorder_rejects_non_finite_values(value: float) -> None:
    recorder = MetricRecorder(lambda kind, data: None)
    with pytest.raises(ValueError, match="non-finite"):
        recorder.scalar("x", value, unit="ms", evidence=EvidenceClass.MEASURED_CPU)


# Proves the plugin design: any ExperimentModule subclass can be registered and described.
def test_a_custom_module_can_be_registered() -> None:
    class EmptyConfig(BaseModel):
        pass

    class Custom(ExperimentModule[EmptyConfig]):
        key = "test.custom"
        version = "1.0.0"
        name = "Custom"
        description = "test"
        config_model = EmptyConfig

        def run(self, config: EmptyConfig, ctx: ExperimentContext) -> None:
            ctx.log("hi")

    registry = ModuleRegistry([DummyExperiment, Custom])
    assert [info.module_key for info in registry.describe()] == ["diagnostics.dummy", "test.custom"]
