"""Application factory.

WHAT THIS FILE IS FOR
    Builds the FastAPI application inside a FUNCTION (create_app) instead of creating a global
    ``app`` at import time. Tests can then build their own app with test settings, and importing
    this module has no side effects (no env reading, no network).

WHERE IT SITS IN THE WORKFLOW
    __main__.py: uvicorn.run(create_app(settings))       -> the real server
    tests/conftest.py: TestClient(create_app(settings))  -> in-process test app
    Routers are plugged in here: health, modules and runs (Step 3). The lifespan hook builds the
    one RunManager at startup and calls shutdown() on exit so no child process is orphaned.

ON THE FRONTEND
    Nothing directly. FastAPI also serves interactive API docs at http://localhost:8000/docs.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from mlsl_worker import __version__
from mlsl_worker.app.dependencies import get_settings
from mlsl_worker.app.errors import install_error_handlers
from mlsl_worker.app.routes import health, modules, runs
from mlsl_worker.core.config import Settings
from mlsl_worker.core.config import get_settings as load_settings
from mlsl_worker.core.device import available_devices
from mlsl_worker.execution.event_forwarder import HttpEventTransport
from mlsl_worker.execution.registry import get_registry
from mlsl_worker.execution.run_manager import RunManager


# The only place the concrete parts are chosen: HTTP transport to the backend, the module
# registry and PyTorch's device list. Everything else works with what it is handed.
def _build_run_manager(settings: Settings) -> RunManager:
    transport = HttpEventTransport.from_settings(settings)
    return RunManager(settings, get_registry(), transport, available_devices)


def create_app(settings: Settings | None = None, run_manager: RunManager | None = None) -> FastAPI:
    """Build the app. Tests pass ``settings`` and a ``run_manager`` with a fake transport."""

    # Before yield: runs once at server start. After yield: once at stop (Ctrl+C, docker stop).
    # Building the manager here (not at import) keeps importing this module side-effect free.
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        manager = run_manager or _build_run_manager(settings or load_settings())
        app.state.run_manager = manager
        yield
        manager.shutdown()  # stop children so no orphan keeps running after the worker exits

    app = FastAPI(title="ML Systems Lab Worker", version=__version__, lifespan=lifespan)
    install_error_handlers(app)  # WorkerError -> 400 / 404 / 409 / 503 (app/errors.py)
    app.include_router(health.router)  # GET /v1/health
    app.include_router(modules.router)  # GET /v1/modules
    app.include_router(runs.router)  # POST /v1/runs, GET /v1/runs/{id}, POST .../cancel
    if settings is not None:
        # Every route that asks for get_settings() now receives THESE settings instead.
        app.dependency_overrides[get_settings] = lambda: settings
    return app
