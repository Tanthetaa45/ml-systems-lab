"""FastAPI dependencies. Routes depend on these functions, so tests can swap them out via
``app.dependency_overrides[get_settings] = lambda: test_settings``.

WHAT THIS FILE IS FOR
    FastAPI's version of dependency injection. A route declares
    ``settings: Annotated[Settings, Depends(get_settings)]`` and FastAPI calls get_settings() to
    supply it, instead of the route importing a global object.

WHERE IT SITS IN THE WORKFLOW
    GET /v1/health -> FastAPI sees Depends(get_settings) -> calls this function (or the override
    installed by create_app(settings)) -> passes the Settings into the route function.

ON THE FRONTEND
    Nothing: internal wiring.
"""

from mlsl_worker.core.config import Settings
from mlsl_worker.core.config import get_settings as _load_settings
from mlsl_worker.execution.registry import ModuleRegistry
from mlsl_worker.execution.registry import get_registry as _load_registry


# A thin wrapper (rather than re-exporting core.config.get_settings) gives the app ONE stable key
# for dependency_overrides, independent of how settings are loaded.
def get_settings() -> Settings:
    return _load_settings()


# Same pattern for the module registry: tests can swap it via dependency_overrides[get_registry].
def get_registry() -> ModuleRegistry:
    return _load_registry()
