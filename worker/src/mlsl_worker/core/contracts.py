"""Pydantic models for the wire messages in docs/api/worker-protocol.md.

WHAT THIS FILE IS FOR
    The Python half of the backend <-> worker protocol. The Java records in execution/client/dto and
    execution/ingest/dto are the other half; both implement the same document, so change the doc
    first. Step 1 added ModuleInfo; Step 3 adds the run messages: RunRequest, RunAccepted,
    RunStatus, RunEvent and EventBatch.

WHERE IT SITS IN THE WORKFLOW
    ModuleRegistry.describe() builds ModuleInfo -> GET /v1/modules serialises it with camelCase
    aliases -> the backend's WorkerClient (Step 2) reads it into a Java record.
    Backend scheduler -> POST /v1/runs (RunRequest) -> RunManager -> 202 RunAccepted.
    Child events -> supervisor gives each a seq (RunEvent) -> EventForwarder POSTs an EventBatch
    to the backend -> experiment_logs / experiment_metrics rows (Step 4).
    Backend watchdog -> GET /v1/runs/{id} -> RunStatus.

ON THE FRONTEND
    Nothing directly: these are worker <-> backend messages only. The events they carry become
    the charts, live log and status badge on the experiment page once the backend stores them.
"""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


# Shared base: snake_case in Python, camelCase on the wire; populate_by_name lets Python code use
# the snake_case names; extra="ignore" = unknown fields are skipped (protocol §3, Versioning).
class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="ignore")


# One entry of GET /v1/modules -> one row of the backend's implementations table.
class ModuleInfo(CamelModel):
    module_key: str  # -> "moduleKey"
    version: str
    paper_slug: str | None  # -> "paperSlug"; null for diagnostics
    name: str
    description: str
    supported_devices: list[str]  # -> "supportedDevices"
    config_schema: dict[str, Any]  # -> "configSchema": the config model's JSON Schema


# Body of POST /v1/runs: everything the child needs to run one experiment.
class RunRequest(CamelModel):
    experiment_id: UUID
    module_key: str
    module_version: str
    config: dict[str, Any]
    workload: dict[str, Any]
    seed: int
    device: str


# 202 answer to POST /v1/runs: "accepted, the child is being spawned".
class RunAccepted(CamelModel):
    experiment_id: UUID
    accepted_at: datetime


# The four states a run can have on the worker; Literal means Pydantic rejects any other string.
type RunState = Literal["RUNNING", "SUCCEEDED", "FAILED", "CANCELLED"]


# GET /v1/runs/{id}: what the watchdog uses to reconcile. lastSeq = how many events so far.
class RunStatus(CamelModel):
    experiment_id: UUID
    state: RunState
    pid: int | None
    last_seq: int
    exit_code: int | None


# One event on its way to the backend. seq is assigned by the supervisor, never by the child.
class RunEvent(CamelModel):
    seq: int
    type: str
    ts: datetime
    data: dict[str, Any]


# Body of POST /internal/v1/runs/{id}/events.
class EventBatch(CamelModel):
    events: list[RunEvent]
