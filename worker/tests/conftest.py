"""Shared fixtures. Settings are built explicitly so tests never depend on your local .env.

WHAT THIS FILE IS FOR
    pytest automatically loads conftest.py and makes its fixtures available to every test in this
    folder. A fixture is a function whose return value pytest passes into any test that names it
    as a parameter, e.g. ``def test_x(client: TestClient)``.

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest -> test asks for `client` -> pytest builds `settings` first
    (fixed test values, temp artifact dir) -> create_app(settings, run_manager) -> TestClient wraps
    it so tests can call the API in-process, with no real server or network.
    Step 3: RecordingTransport replaces the HTTP transport to the backend, so run events are kept
    in memory (per experiment) instead of being POSTed; the run_manager fixture uses it and shuts
    down every child process after each test.

ON THE FRONTEND
    Nothing: test only.
"""

import threading
from collections.abc import Iterator, Sequence
from pathlib import Path
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from mlsl_worker.app.main import create_app
from mlsl_worker.core.config import Settings
from mlsl_worker.core.contracts import RunEvent
from mlsl_worker.execution.event_forwarder import (
    EventTransport,
    SendOutcome,
    SendResult,
)
from mlsl_worker.execution.registry import ModuleRegistry
from mlsl_worker.execution.run_manager import RunManager


class RecordingTransport(EventTransport):
    """Stands in for the backend: records every batch and answers with scripted outcomes."""

    def __init__(self, script: Sequence[SendResult] = ()) -> None:
        self.batches: list[tuple[UUID, list[RunEvent]]] = []
        self._script = list(script)
        self._lock = threading.Lock()

    def send(self, experiment_id: UUID, events: Sequence[RunEvent]) -> SendResult:
        with self._lock:
            self.batches.append((experiment_id, list(events)))
            return self._script.pop(0) if self._script else SendResult(SendOutcome.ACCEPTED)

    def events(self, experiment_id: UUID) -> list[RunEvent]:
        """What the backend would hold for one run: de-duplicated by seq, in seq order."""
        with self._lock:
            by_seq = {
                e.seq: e for run, batch in self.batches if run == experiment_id for e in batch
            }
        return [by_seq[s] for s in sorted(by_seq)]

    def types(self, experiment_id: UUID) -> list[str]:
        return [e.type for e in self.events(experiment_id)]


@pytest.fixture
def settings(tmp_path: Path) -> Settings:  # tmp_path: a fresh temporary directory per test
    return Settings(
        _env_file=None,  # ignore the repo's .env
        backend_base_url="http://backend.test:8080",  # type: ignore[arg-type]
        worker_shared_secret="test-secret",  # type: ignore[arg-type]
        worker_max_concurrent_runs=2,  # 2 (not the default 1) so tests prove it's really read
        artifact_root=tmp_path / "artifacts",
        cancel_grace_seconds=2.0,
        git_commit="testsha",
    )


@pytest.fixture
def transport() -> RecordingTransport:
    return RecordingTransport()


@pytest.fixture
def run_manager(settings: Settings, transport: RecordingTransport) -> Iterator[RunManager]:
    manager = RunManager(settings, ModuleRegistry(), transport, lambda: ["cpu"])
    yield manager
    manager.shutdown()  # never leave a child process behind


@pytest.fixture
def client(settings: Settings, run_manager: RunManager) -> Iterator[TestClient]:
    # "with" runs the app's startup/shutdown hooks; yield hands the client to the test, and the
    # code after yield (closing it) runs when the test finishes.
    with TestClient(create_app(settings, run_manager)) as test_client:
        yield test_client
