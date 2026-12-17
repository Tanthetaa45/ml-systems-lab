"""Application factory.

WHAT THIS FILE IS FOR
    Builds the FastAPI application inside a FUNCTION (create_app) instead of creating a global
    ``app`` at import time. Tests can then build their own app with test settings, and importing
    this module has no side effects (no env reading, no network).

WHERE IT SITS IN THE WORKFLOW
    __main__.py: uvicorn.run(create_app(settings))       -> the real server
    tests/conftest.py: TestClient(create_app(settings))  -> in-process test app
    Routers are plugged in here: health and modules now; runs later in Milestone 2b.

ON THE FRONTEND
    Nothing directly. FastAPI also serves interactive API docs at http://localhost:8000/docs.
"""

from fastapi import FastAPI

from mlsl_worker import __version__
from mlsl_worker.app.dependencies import get_settings
from mlsl_worker.app.routes import health, modules
from mlsl_worker.core.config import Settings


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build a FastAPI app. Pass ``settings`` (tests) to bypass environment loading entirely."""
    app = FastAPI(title="ML Systems Lab Worker", version=__version__)  # shown in /docs
    app.include_router(health.router)  # adds GET /v1/health
    app.include_router(modules.router)  # adds GET /v1/modules
    if settings is not None:
        # Every route that asks for get_settings() now receives THESE settings instead.
        app.dependency_overrides[get_settings] = lambda: settings
    return app
