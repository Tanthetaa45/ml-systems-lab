"""``GET /v1/health``: see docs/api/worker-protocol.md §1."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from mlsl_worker import __version__
from mlsl_worker.app.dependencies import get_settings
from mlsl_worker.core.config import Settings
from mlsl_worker.core.device import available_devices

router = APIRouter(prefix="/v1", tags=["health"])


class HealthResponse(BaseModel):
    # Python attributes stay snake_case; the JSON on the wire is camelCase (activeRuns, ...).
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    status: Literal["UP"]
    worker_version: str
    git_commit: str
    max_concurrent_runs: int
    active_runs: int
    available_slots: int
    devices: list[str]


@router.get("/health", response_model=HealthResponse)
def health(settings: Annotated[Settings, Depends(get_settings)]) -> HealthResponse:
    active_runs = 0  # the run manager (Milestone 2b) will supply the real count
    return HealthResponse(
        status="UP",
        worker_version=__version__,
        git_commit=settings.git_commit,
        max_concurrent_runs=settings.worker_max_concurrent_runs,
        active_runs=active_runs,
        available_slots=settings.worker_max_concurrent_runs - active_runs,
        devices=available_devices(),
    )
