"""Pydantic models for the wire messages in docs/api/worker-protocol.md.

WHAT THIS FILE IS FOR
    The Python half of the backend <-> worker protocol. The Java records in execution/client/dto and
    execution/ingest/dto are the other half; both implement the same document, so change the doc
    first. Step 1 adds ModuleInfo; Steps 3-4 add the run request, run status and event models here.

WHERE IT SITS IN THE WORKFLOW
    ModuleRegistry.describe() builds ModuleInfo -> GET /v1/modules serialises it with camelCase
    aliases -> the backend's WorkerClient (Step 2) reads it into a Java record.

ON THE FRONTEND
    Nothing directly: these are worker <-> backend messages only.
"""

from typing import Any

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
