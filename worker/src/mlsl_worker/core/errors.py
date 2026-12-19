"""Worker exception hierarchy.

WHAT THIS FILE IS FOR
    The errors the worker raises on purpose, the Python counterparts of the backend's
    ResourceNotFoundException / InvalidRequestException. Catching ``WorkerError`` catches all
    of them.

WHERE IT SITS IN THE WORKFLOW
    ModuleRegistry.get()             -> UnknownModuleError  -> POST /v1/runs answers 404 (Step 3)
    ModuleRegistry.validate_config() -> InvalidConfigError  -> POST /v1/runs answers 400 (Step 3)
    RunManager.submit()              -> RunAlreadyExistsError -> 409 (backend: already accepted)
                                     -> NoFreeSlotError       -> 503 (backend: retry later)
    RunManager.status()/cancel()     -> RunNotFoundError      -> 404
    The backend then marks the experiment FAILED with DISPATCH_REJECTED / INVALID_CONFIG.
    app/errors.py (Step 3d) is the single place that maps each class to its status code.

ON THE FRONTEND
    Indirectly: the failure reason and message shown on a FAILED experiment's page (Milestone 4).
"""

from typing import Any
from uuid import UUID


class WorkerError(Exception):
    """Base class: every deliberate worker error."""


class UnknownModuleError(WorkerError):
    """No module with this key, or the key exists but with a different version."""

    def __init__(self, module_key: str, version: str | None = None) -> None:
        self.module_key = module_key
        self.version = version
        suffix = f" version {version}" if version is not None else ""
        super().__init__(f"Unknown module '{module_key}'{suffix}")


class InvalidConfigError(WorkerError):
    """The config failed the module's Pydantic model. ``errors`` = [{field, message}, ...],
    the same shape as the backend's ApiError, so it can be passed straight through."""

    def __init__(self, module_key: str, errors: list[dict[str, Any]]) -> None:
        self.module_key = module_key
        self.errors = errors
        super().__init__(f"Invalid config for module '{module_key}': {errors}")


class RunAlreadyExistsError(WorkerError):
    """This experiment id was already dispatched to this worker (POST /v1/runs -> 409)."""

    def __init__(self, experiment_id: UUID) -> None:
        self.experiment_id = experiment_id
        super().__init__(f"Run {experiment_id} already exists")


class RunNotFoundError(WorkerError):
    """No run with this id is known (or it was forgotten after the retention period) -> 404."""

    def __init__(self, experiment_id: UUID) -> None:
        self.experiment_id = experiment_id
        super().__init__(f"Run {experiment_id} not found")


class NoFreeSlotError(WorkerError):
    """Every run slot is busy (POST /v1/runs -> 503); the backend retries later."""

    def __init__(self, max_concurrent_runs: int) -> None:
        self.max_concurrent_runs = max_concurrent_runs
        super().__init__(f"All {max_concurrent_runs} run slot(s) are busy")
