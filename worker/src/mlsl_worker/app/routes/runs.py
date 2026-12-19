"""Run commands: POST /v1/runs, GET /v1/runs/{id}, POST /v1/runs/{id}/cancel.

WHAT THIS FILE IS FOR
    Three thin endpoints from docs/api/worker-protocol.md §1. All logic lives in RunManager; a
    route only passes the call through (HTTP here, runs there). Errors are not handled here:
    app/errors.py turns RunManager's exceptions into 400 / 404 / 409 / 503.

WHERE IT SITS IN THE WORKFLOW
    Backend ExperimentScheduler (Step 5) -> POST /v1/runs -> RunManager.submit() -> child process.
    Backend watchdog -> GET /v1/runs/{id}.  User presses Cancel -> backend -> POST .../cancel.
    Every route requires X-Worker-Token (router-level dependency, so none can forget it).

ON THE FRONTEND
    Indirectly: "Run" and "Cancel" on the experiment page end up here via the backend.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from mlsl_worker.app.dependencies import get_run_manager, require_worker_token
from mlsl_worker.core.contracts import RunAccepted, RunRequest, RunStatus
from mlsl_worker.execution.run_manager import RunManager

# dependencies=[...] on the router: the token check runs before every route in this file.
router = APIRouter(prefix="/v1/runs", tags=["runs"], dependencies=[Depends(require_worker_token)])

# Type alias so each route writes `runs: Runs` instead of repeating the Depends.
Runs = Annotated[RunManager, Depends(get_run_manager)]


# FastAPI validates the RunRequest body first (bad shape -> 422). 202 = accepted, child starting.
@router.post("", status_code=202, response_model=RunAccepted)
def submit_run(request: RunRequest, runs: Runs) -> RunAccepted:
    return runs.submit(request)


@router.get("/{experiment_id}", response_model=RunStatus)
def get_run(experiment_id: UUID, runs: Runs) -> RunStatus:
    return runs.status(experiment_id)


# 202: cancel requested; the run reaches CANCELLED a moment later (SIGTERM, then SIGKILL).
@router.post("/{experiment_id}/cancel", status_code=202, response_model=RunStatus)
def cancel_run(experiment_id: UUID, runs: Runs) -> RunStatus:
    return runs.cancel(experiment_id)
