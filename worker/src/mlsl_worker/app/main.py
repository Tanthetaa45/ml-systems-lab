"""Application factory."""

from fastapi import FastAPI

from mlsl_worker import __version__
from mlsl_worker.app.dependencies import get_settings
from mlsl_worker.app.routes import health
from mlsl_worker.core.config import Settings


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build a FastAPI app. Pass ``settings`` (tests) to bypass environment loading entirely."""
    app = FastAPI(title="ML Systems Lab Worker", version=__version__)
    app.include_router(health.router)
    if settings is not None:
        app.dependency_overrides[get_settings] = lambda: settings
    return app
