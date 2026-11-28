"""Shared fixtures. Settings are built explicitly so tests never depend on your local .env.

WHAT THIS FILE IS FOR
    pytest automatically loads conftest.py and makes its fixtures available to every test in this
    folder. A fixture is a function whose return value pytest passes into any test that names it
    as a parameter, e.g. ``def test_x(client: TestClient)``.

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest -> test asks for `client` -> pytest builds `settings` first
    (fixed test values, temp artifact dir) -> create_app(settings) -> TestClient wraps it so tests
    can call the API in-process, with no real server or network.

ON THE FRONTEND
    Nothing: test only.
"""

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from mlsl_worker.app.main import create_app
from mlsl_worker.core.config import Settings


@pytest.fixture
def settings(tmp_path: Path) -> Settings:  # tmp_path: a fresh temporary directory per test
    return Settings(
        _env_file=None,  # ignore the repo's .env
        backend_base_url="http://backend.test:8080",  # type: ignore[arg-type]
        worker_shared_secret="test-secret",  # type: ignore[arg-type]
        worker_max_concurrent_runs=2,  # 2 (not the default 1) so tests prove it's really read
        artifact_root=tmp_path / "artifacts",
        git_commit="testsha",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    # "with" runs the app's startup/shutdown hooks; yield hands the client to the test, and the
    # code after yield (closing it) runs when the test finishes.
    with TestClient(create_app(settings)) as test_client:
        yield test_client
