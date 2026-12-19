"""Typed worker settings read from environment variables (the Python twin of WorkerProperties).

WHAT THIS FILE IS FOR
    One validated ``Settings`` object holding everything the worker needs from its environment:
    port, backend URL, shared secret, how many runs may execute at once, where artifacts go.
    pydantic-settings reads env vars (and the repo's .env), converts types, and refuses to start
    if a required value is missing or invalid.

WHERE IT SITS IN THE WORKFLOW
    .env / environment -> Settings (this file) -> used by:
      __main__.py         (port, log level)
      routes/health.py    (maxConcurrentRuns, gitCommit in GET /v1/health)
      Milestone 2b:       event forwarder (backend_base_url + X-Worker-Token = shared secret),
                          run manager (max concurrent runs, cancel grace, retention),
                          artifact writer (artifact_root)

ON THE FRONTEND
    Not directly. maxConcurrentRuns / availableSlots reach the backend through /v1/health.
"""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, HttpUrl, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# worker/src/mlsl_worker/core/config.py -> repo root is four parents up.
_REPO_ROOT = Path(__file__).resolve().parents[4]


class Settings(BaseSettings):
    """Field names map to env vars case-insensitively: ``worker_port`` <- ``WORKER_PORT``."""

    model_config = SettingsConfigDict(
        env_file=_REPO_ROOT / ".env",  # convenience for native dev; real env vars take precedence
        env_file_encoding="utf-8",
        extra="ignore",  # .env also holds backend/Postgres variables that are not ours
    )

    worker_port: int = 8000  # WORKER_PORT
    backend_base_url: HttpUrl  # BACKEND_BASE_URL (required): where to POST run events (M2b)
    worker_shared_secret: SecretStr  # required; SecretStr prints as ********** if logged
    worker_max_concurrent_runs: int = Field(default=1, ge=1)  # >= 1; keep 1 for clean timings
    artifact_root: Path  # ARTIFACT_ROOT (required): run outputs go to <root>/<experiment-id>/
    cancel_grace_seconds: float = Field(default=5.0, gt=0)  # SIGTERM -> wait -> SIGKILL
    run_retention_seconds: float = Field(default=3600.0, gt=0)  # finished runs kept for GET
    git_commit: str = "unknown"  # injected at Docker build time; recorded in manifests
    log_level: str = "INFO"

    # Runs after the value is parsed. A relative path is resolved from the REPO ROOT so the worker
    # writes to the same artifacts/ folder the backend reads, whatever directory it was started in.
    @field_validator("artifact_root")
    @classmethod
    def _anchor_relative_to_repo(cls, value: Path) -> Path:
        # ARTIFACT_ROOT=./artifacts in .env means the repo's artifacts/ dir, not worker/artifacts.
        return value if value.is_absolute() else (_REPO_ROOT / value).resolve()


# lru_cache(maxsize=1): build Settings only on the first call, then return the same object.
@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Build settings once per process. Missing required values raise ``ValidationError``."""
    return Settings()  # required fields come from the environment / .env
