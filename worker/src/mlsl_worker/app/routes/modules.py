"""``GET /v1/modules``: see docs/api/worker-protocol.md §1.

WHAT THIS FILE IS FOR
    Tells the backend which modules (and versions) this worker can run, with each config's
    JSON Schema.

WHERE IT SITS IN THE WORKFLOW
    Backend ImplementationSyncService (Step 2), at startup and periodically:
      GET http://localhost:8000/v1/modules -> upsert implementations rows; rows the worker no longer
      lists are marked inactive (which is what makes create/rerun answer 409).

ON THE FRONTEND
    Indirectly: the implementations listed on each paper page and the New Experiment form
    (Milestone 4).
"""

from typing import Annotated

from fastapi import APIRouter, Depends

from mlsl_worker.app.dependencies import get_registry
from mlsl_worker.core.contracts import ModuleInfo
from mlsl_worker.execution.registry import ModuleRegistry

router = APIRouter(prefix="/v1", tags=["modules"])


# response_model_by_alias: serialise with the camelCase aliases (moduleKey, configSchema, ...).
@router.get("/modules", response_model=list[ModuleInfo], response_model_by_alias=True)
def list_modules(registry: Annotated[ModuleRegistry, Depends(get_registry)]) -> list[ModuleInfo]:
    return registry.describe()
