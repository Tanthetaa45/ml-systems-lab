"""Typed worker settings read from environment variables (the Python twin of WorkerProperties)."""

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

    worker_port: int = 8000
    backend_base_url: HttpUrl
    worker_shared_secret: SecretStr
    worker_max_concurrent_runs: int = Field(default=1, ge=1)
    artifact_root: Path
    git_commit: str = "unknown"
    log_level: str = "INFO"

    @field_validator("artifact_root")
    @classmethod
    def _anchor_relative_to_repo(cls, value: Path) -> Path:
        # ARTIFACT_ROOT=./artifacts in .env means the repo's artifacts/ dir, not worker/artifacts.
        return value if value.is_absolute() else (_REPO_ROOT / value).resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Build settings once per process. Missing required values raise ``ValidationError``."""
    return Settings()  # required fields come from the environment / .env
