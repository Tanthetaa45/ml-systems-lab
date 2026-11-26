"""FastAPI dependencies. Routes depend on these functions, so tests can swap them out via
``app.dependency_overrides[get_settings] = lambda: test_settings``."""

from mlsl_worker.core.config import Settings
from mlsl_worker.core.config import get_settings as _load_settings


def get_settings() -> Settings:
    return _load_settings()
