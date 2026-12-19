"""``GET /v1/health``: see docs/api/worker-protocol.md §1.

WHAT THIS FILE IS FOR
    The worker's health endpoint: "am I up, which version, how much capacity is free, which
    devices do I have?" The response shape is fixed by the protocol document; the Java DTO
    WorkerHealthResponse (Milestone 2b) is the other implementation of the same contract.

WHERE IT SITS IN THE WORKFLOW
    Backend ExperimentScheduler (M2b), every poll interval:
      GET http://localhost:8000/v1/health -> availableSlots
      -> 0 or unreachable: dispatch nothing this round; >= 1: claim a QUEUED experiment and send it.
    availableSlots = maxConcurrentRuns - RunManager.active_runs (real since Step 3).
    Today you can call it with curl or open http://localhost:8000/docs.

ON THE FRONTEND (Milestone 4)
    Possibly a "Worker: UP · 1 free slot · cpu, mps" indicator next to the backend status
    (relayed by the backend; the browser never calls the worker directly).
"""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from mlsl_worker import __version__
from mlsl_worker.app.dependencies import get_run_manager, get_settings
from mlsl_worker.core.config import Settings
from mlsl_worker.core.device import available_devices
from mlsl_worker.execution.run_manager import RunManager

# A group of routes with a shared URL prefix; create_app() plugs it into the application.
router = APIRouter(prefix="/v1", tags=["health"])


class HealthResponse(BaseModel):
    # Python attributes stay snake_case; the JSON on the wire is camelCase (activeRuns, ...).
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    status: Literal["UP"]  # only "UP": if the worker can answer at all, it is up
    worker_version: str  # -> "workerVersion": "0.1.0"
    git_commit: str  # -> "gitCommit": code version of the worker
    max_concurrent_runs: int  # -> "maxConcurrentRuns": capacity from settings
    active_runs: int  # -> "activeRuns": runs executing right now
    available_slots: int  # -> "availableSlots": max - active; the scheduler reads this
    devices: list[str]  # -> "devices": ["cpu", "mps"]


# response_model: FastAPI validates the result against HealthResponse and serialises it using the
# camelCase aliases. Depends(get_settings): FastAPI injects the Settings (or the test override).
@router.get("/health", response_model=HealthResponse)
def health(
    settings: Annotated[Settings, Depends(get_settings)],
    runs: Annotated[RunManager, Depends(get_run_manager)],
) -> HealthResponse:
    active_runs = runs.active_runs  # live count from the RunManager (Step 3)
    return HealthResponse(
        status="UP",
        worker_version=__version__,
        git_commit=settings.git_commit,
        max_concurrent_runs=settings.worker_max_concurrent_runs,
        active_runs=active_runs,
        available_slots=settings.worker_max_concurrent_runs - active_runs,
        devices=available_devices(),
    )
