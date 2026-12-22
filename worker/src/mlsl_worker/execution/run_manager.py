"""All runs on this worker: admission (validation, slots, duplicates), lookup, cancel, shutdown.

WHAT THIS FILE IS FOR
    RunManager is the single owner of every RunSupervisor on this worker. submit() decides whether
    a run may start (known module, valid config, available device, new id, free slot) and raises
    the matching WorkerError when not; status()/cancel()/wait() find a run by experiment id;
    shutdown() stops every child when the worker exits. Finished runs are kept for
    run_retention_seconds so the backend watchdog can still query them.

WHERE IT SITS IN THE WORKFLOW
    Backend scheduler -> POST /v1/runs -> RunManager.submit() -> RunSupervisor.start() -> child.
    Errors -> app/errors.py (Step 3d) -> 400 / 404 / 409 / 503 -> backend reaction (protocol §1).
    GET /v1/health -> active_runs -> availableSlots, which the scheduler reads before dispatching.

ON THE FRONTEND
    409/503 are why an experiment stays QUEUED instead of FAILED while the worker is busy; 400/404
    become INVALID_CONFIG / DISPATCH_REJECTED in the experiment's red failure box.
"""

import threading
import time
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from mlsl_worker.core.config import Settings
from mlsl_worker.core.contracts import RunAccepted, RunRequest, RunStatus
from mlsl_worker.core.environment import Provenance, ProvenanceProbe
from mlsl_worker.core.errors import (
    InvalidConfigError,
    NoFreeSlotError,
    RunAlreadyExistsError,
    RunNotFoundError,
)
from mlsl_worker.execution.event_forwarder import EventForwarder, EventTransport
from mlsl_worker.execution.registry import ModuleClass, ModuleRegistry
from mlsl_worker.execution.supervisor import RunSupervisor


class RunManager:
    # Everything it depends on is passed in. devices: production passes available_devices (asks
    # PyTorch), tests pass lambda: ["cpu"] so results don't depend on the machine.
    def __init__(
        self,
        settings: Settings,
        registry: ModuleRegistry,
        transport: EventTransport,
        devices: Callable[[], list[str]],
        provenance: ProvenanceProbe | None = None,
    ) -> None:
        self._settings = settings
        self._registry = registry
        self._transport = transport
        self._devices = devices
        self._provenance = provenance or ProvenanceProbe(settings.git_commit)
        self._lock = threading.Lock()  # guards _runs (several HTTP requests can arrive at once)
        self._runs: dict[UUID, RunSupervisor] = {}

    @property
    def max_concurrent_runs(self) -> int:
        return self._settings.worker_max_concurrent_runs

    @property
    def active_runs(self) -> int:
        with self._lock:
            return self._count_active()

    def submit(self, request: RunRequest) -> RunAccepted:
        # 1-3: read-only and slow-ish (schema, PyTorch device query), so outside the lock.
        module = self._registry.get(request.module_key, request.module_version)
        config = self._registry.validate_config(module, request.config)
        self._check_device(module, request.device)
        provenance = self._provenance.capture(request.device)  # runs git: outside the lock too
        # 4: "is there a slot?" and "take the slot" must happen together under the lock, or two
        # simultaneous requests could both see one free slot and both start.
        with self._lock:
            self._forget_expired()
            if request.experiment_id in self._runs:
                raise RunAlreadyExistsError(request.experiment_id)
            if self._count_active() >= self.max_concurrent_runs:
                raise NoFreeSlotError(self.max_concurrent_runs)
            supervisor = self._new_supervisor(request, config.model_dump(mode="json"), provenance)
            self._runs[request.experiment_id] = supervisor
            supervisor.start()
        return RunAccepted(experiment_id=request.experiment_id, accepted_at=datetime.now(UTC))

    def status(self, experiment_id: UUID) -> RunStatus:
        return self._find(experiment_id).status()

    def cancel(self, experiment_id: UUID) -> RunStatus:
        run = self._find(experiment_id)
        run.cancel()
        return run.status()

    # Until the run ended AND its events are delivered; used by tests (and handy in a REPL).
    def wait(self, experiment_id: UUID, timeout: float | None = None) -> bool:
        return self._find(experiment_id).wait(timeout)

    # Worker is stopping (lifespan, Step 3d): stop every child so none is left orphaned.
    def shutdown(self) -> None:
        with self._lock:
            runs = list(self._runs.values())
        for run in runs:
            run.cancel()
        for run in runs:
            run.wait(self._settings.cancel_grace_seconds + 1)
        self._transport.close()

    # One forwarder per run, all sharing the worker's single HTTP transport.
    def _new_supervisor(
        self, request: RunRequest, resolved_config: dict[str, Any], provenance: Provenance
    ) -> RunSupervisor:
        return RunSupervisor(
            request,
            EventForwarder(request.experiment_id, self._transport),
            artifact_dir=self._settings.artifact_root / str(request.experiment_id),
            resolved_config=resolved_config,
            provenance=provenance,
            cancel_grace_seconds=self._settings.cancel_grace_seconds,
        )

    # No lock here: callers already hold it, and threading.Lock is not re-entrant (taking it twice
    # from the same thread would deadlock).
    def _count_active(self) -> int:
        return sum(1 for run in self._runs.values() if run.is_active)

    def _find(self, experiment_id: UUID) -> RunSupervisor:
        with self._lock:
            self._forget_expired()
            run = self._runs.get(experiment_id)
        if run is None:
            raise RunNotFoundError(experiment_id)
        return run

    # Drop runs that finished more than run_retention_seconds ago, so _runs doesn't grow forever.
    def _forget_expired(self) -> None:
        cutoff = time.monotonic() - self._settings.run_retention_seconds
        expired = [
            run_id
            for run_id, run in self._runs.items()
            if run.finished_at is not None and run.finished_at < cutoff
        ]
        for run_id in expired:
            del self._runs[run_id]

    # The requested device must be supported by the module AND present on this machine.
    def _check_device(self, module: ModuleClass, device: str) -> None:
        if device not in module.supported_devices:
            problem = f"module supports {list(module.supported_devices)}"
        elif device not in self._devices():
            problem = f"device is not available on this worker ({self._devices()})"
        else:
            return
        raise InvalidConfigError(module.key, [{"field": "device", "message": problem}])
