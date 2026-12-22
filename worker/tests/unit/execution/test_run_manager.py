"""RunManager + RunSupervisor + child, with REAL child processes running diagnostics.dummy.

WHAT THIS FILE IS FOR
    End-to-end checks of one worker run without HTTP: success, same seed -> same metrics, module
    exception -> MODULE_ERROR, os._exit -> CHILD_CRASHED, cancel -> CANCELLED, plus admission
    errors (duplicate id, no free slot, unknown module, bad config, unavailable device).

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest -> run_manager fixture (conftest.py) with a RecordingTransport
    -> real `python -m mlsl_worker.execution.child` processes -> events captured per run.

ON THE FRONTEND
    Nothing: test only. These are the Milestone 2b exit criteria that later show up as status
    badges and failure reasons on the experiment page.
"""

import json
from typing import Any
from uuid import UUID, uuid4

import pytest
from tests.conftest import RecordingTransport

from mlsl_worker.core.config import Settings
from mlsl_worker.core.contracts import RunRequest
from mlsl_worker.core.errors import (
    InvalidConfigError,
    NoFreeSlotError,
    RunAlreadyExistsError,
    RunNotFoundError,
    UnknownModuleError,
)
from mlsl_worker.execution.run_manager import RunManager

pytestmark = pytest.mark.integration  # spawns processes


def _request(experiment_id: UUID | None = None, **config: Any) -> RunRequest:
    return RunRequest(
        experiment_id=experiment_id or uuid4(),
        module_key="diagnostics.dummy",
        module_version="0.1.0",
        config={"steps": 3, "step_seconds": 0, **config},
        workload={"generator": "none", "params": {}},
        seed=42,
        device="cpu",
    )


def _run_to_end(manager: RunManager, request: RunRequest) -> UUID:
    manager.submit(request)
    assert manager.wait(request.experiment_id, timeout=30), "run did not finish"
    return request.experiment_id


def test_successful_run_emits_started_metrics_and_completed(
    run_manager: RunManager, transport: RecordingTransport
) -> None:
    run_id = _run_to_end(run_manager, _request())
    types = transport.types(run_id)
    assert types[0] == "run.started"
    assert types[-1] == "run.completed"
    assert types.count("metric") == 4  # 3 series points + 1 mean
    assert [e.seq for e in transport.events(run_id)] == list(range(1, len(types) + 1))
    status = run_manager.status(run_id)
    assert (status.state, status.exit_code) == ("SUCCEEDED", 0)


def _manifest(settings: Settings, run_id: UUID) -> dict[str, Any]:
    path = settings.artifact_root / str(run_id) / "manifest.json"
    manifest: dict[str, Any] = json.loads(path.read_text())
    return manifest


def test_run_leaves_a_manifest_and_announces_its_files(
    run_manager: RunManager, transport: RecordingTransport, settings: Settings
) -> None:
    run_id = _run_to_end(run_manager, _request())
    events = transport.events(run_id)
    files = [e.data["relativePath"] for e in events if e.type == "artifact"]
    assert files == ["manifest.json", "samples.csv", "manifest.json"]  # start, module, end

    manifest = _manifest(settings, run_id)
    assert manifest["seed"] == 42
    assert manifest["config"]["fail_at_step"] is None  # defaults are filled in
    assert manifest["outcome"] == {"status": "COMPLETED", "exitCode": 0, "failureReason": None}
    assert manifest["environment"] == events[0].data["environment"]  # file and database agree


def test_crashed_and_cancelled_runs_still_get_a_final_manifest(
    run_manager: RunManager, settings: Settings
) -> None:
    crashed = _run_to_end(run_manager, _request(crash_at_step=1))
    assert _manifest(settings, crashed)["outcome"]["failureReason"] == "CHILD_CRASHED"

    request = _request(steps=1000, step_seconds=0.05)
    run_manager.submit(request)
    run_manager.cancel(request.experiment_id)
    assert run_manager.wait(request.experiment_id, timeout=10)
    assert _manifest(settings, request.experiment_id)["outcome"]["status"] == "CANCELLED"


def test_same_seed_gives_same_metric_values(
    run_manager: RunManager, transport: RecordingTransport
) -> None:
    def metric_values(run_id: UUID) -> list[float]:
        return [e.data["value"] for e in transport.events(run_id) if e.type == "metric"]

    first = _run_to_end(run_manager, _request())
    second = _run_to_end(run_manager, _request())
    assert metric_values(first) == metric_values(second)


def test_module_exception_becomes_module_error(
    run_manager: RunManager, transport: RecordingTransport
) -> None:
    run_id = _run_to_end(run_manager, _request(fail_at_step=1))
    failed = transport.events(run_id)[-1]
    assert failed.type == "run.failed"
    assert failed.data["reason"] == "MODULE_ERROR"
    assert failed.data["exitCode"] == 1
    assert any(  # the traceback reached the run log through stderr
        e.type == "log" and e.data["logger"] == "child.stderr" for e in transport.events(run_id)
    )


def test_abrupt_exit_becomes_child_crashed(
    run_manager: RunManager, transport: RecordingTransport
) -> None:
    run_id = _run_to_end(run_manager, _request(crash_at_step=1))
    failed = transport.events(run_id)[-1]
    assert (failed.type, failed.data["reason"], failed.data["exitCode"]) == (
        "run.failed",
        "CHILD_CRASHED",
        3,
    )


def test_cancel_stops_a_running_child(
    run_manager: RunManager, transport: RecordingTransport
) -> None:
    request = _request(steps=1000, step_seconds=0.05)
    run_manager.submit(request)
    run_manager.cancel(request.experiment_id)
    assert run_manager.wait(request.experiment_id, timeout=10)
    assert run_manager.status(request.experiment_id).state == "CANCELLED"
    assert transport.types(request.experiment_id)[-1] == "run.cancelled"


def test_duplicate_experiment_id_is_rejected(run_manager: RunManager) -> None:
    request = _request(steps=1000, step_seconds=0.05)
    run_manager.submit(request)
    with pytest.raises(RunAlreadyExistsError):
        run_manager.submit(request)


def test_no_free_slot_when_all_runs_are_busy(run_manager: RunManager) -> None:
    for _ in range(run_manager.max_concurrent_runs):
        run_manager.submit(_request(steps=1000, step_seconds=0.05))
    assert run_manager.active_runs == run_manager.max_concurrent_runs
    with pytest.raises(NoFreeSlotError):
        run_manager.submit(_request())


def test_unknown_module_and_bad_config_are_rejected_before_spawning(
    run_manager: RunManager,
) -> None:
    with pytest.raises(UnknownModuleError):
        run_manager.submit(_request().model_copy(update={"module_version": "9.9.9"}))
    with pytest.raises(InvalidConfigError):
        run_manager.submit(_request(steps=0))
    with pytest.raises(InvalidConfigError) as bad_device:
        run_manager.submit(_request().model_copy(update={"device": "cuda"}))
    assert bad_device.value.errors[0]["field"] == "device"
    assert run_manager.active_runs == 0


def test_unknown_run_id_is_not_found(run_manager: RunManager) -> None:
    with pytest.raises(RunNotFoundError):
        run_manager.status(uuid4())
