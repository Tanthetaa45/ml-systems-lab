"""FastAPI dependencies. Routes depend on these functions, so tests can swap them out via
``app.dependency_overrides[get_settings] = lambda: test_settings``.

WHAT THIS FILE IS FOR
    FastAPI's version of dependency injection. A route declares
    ``settings: Annotated[Settings, Depends(get_settings)]`` and FastAPI calls get_settings() to
    supply it, instead of the route importing a global object.

WHERE IT SITS IN THE WORKFLOW
    GET /v1/health -> FastAPI sees Depends(get_settings) -> calls this function (or the override
    installed by create_app(settings)) -> passes the Settings into the route function.
    Step 3: get_run_manager hands routes the one RunManager built at startup; require_worker_token
    guards the /v1/runs routes (missing or wrong X-Worker-Token -> 401).

ON THE FRONTEND
    Nothing: internal wiring.
"""

import secrets
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request

from mlsl_worker.core.config import Settings
from mlsl_worker.core.config import get_settings as _load_settings
from mlsl_worker.execution.registry import ModuleRegistry
from mlsl_worker.execution.registry import get_registry as _load_registry
from mlsl_worker.execution.run_manager import RunManager


# A thin wrapper (rather than re-exporting core.config.get_settings) gives the app ONE stable key
# for dependency_overrides, independent of how settings are loaded.
def get_settings() -> Settings:
    return _load_settings()


# Same pattern for the module registry: tests can swap it via dependency_overrides[get_registry].
def get_registry() -> ModuleRegistry:
    return _load_registry()


# The app builds one RunManager at startup (create_app's lifespan) and keeps it on app.state.
def get_run_manager(request: Request) -> RunManager:
    manager: RunManager = request.app.state.run_manager
    return manager


# Protocol: every backend -> worker command carries X-Worker-Token. Wrong or missing -> 401.
# Header() reads x_worker_token from the "X-Worker-Token" header (underscores -> dashes).
# compare_digest takes the same time however many characters match, so timing leaks nothing.
# /v1/health and /v1/modules stay open on purpose (Docker health check, curl).
def require_worker_token(
    settings: Annotated[Settings, Depends(get_settings)],
    x_worker_token: Annotated[str | None, Header()] = None,
) -> None:
    expected = settings.worker_shared_secret.get_secret_value()
    if x_worker_token is None or not secrets.compare_digest(x_worker_token, expected):
        raise HTTPException(status_code=401, detail="Missing or invalid X-Worker-Token")
