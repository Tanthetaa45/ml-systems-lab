"""Shared fixtures. Settings are built explicitly so tests never depend on your local .env."""

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from mlsl_worker.app.main import create_app
from mlsl_worker.core.config import Settings


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        _env_file=None,  # ignore the repo's .env
        backend_base_url="http://backend.test:8080",  # type: ignore[arg-type]
        worker_shared_secret="test-secret",  # type: ignore[arg-type]
        worker_max_concurrent_runs=2,
        artifact_root=tmp_path / "artifacts",
        git_commit="testsha",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client
