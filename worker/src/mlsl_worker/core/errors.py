"""Worker exception hierarchy.

WHAT THIS FILE IS FOR
    The errors the worker raises on purpose, the Python counterparts of the backend's
    ResourceNotFoundException / InvalidRequestException. Catching ``WorkerError`` catches all
    of them.

WHERE IT SITS IN THE WORKFLOW
    ModuleRegistry.get()             -> UnknownModuleError  -> POST /v1/runs answers 404 (Step 3)
    ModuleRegistry.validate_config() -> InvalidConfigError  -> POST /v1/runs answers 400 (Step 3)
    The backend then marks the experiment FAILED with DISPATCH_REJECTED / INVALID_CONFIG.

ON THE FRONTEND
    Indirectly: the failure reason and message shown on a FAILED experiment's page (Milestone 4).
"""

from typing import Any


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
