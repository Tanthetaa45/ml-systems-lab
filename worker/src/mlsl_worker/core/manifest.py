"""RunManifest: everything needed to repeat one run, as one JSON document.

WHAT THIS FILE IS FOR
    Combines the request (module, seed, workload), the resolved config (defaults filled in), the
    Provenance (code + machine), the timestamps and the outcome into the manifest.json structure
    of docs/architecture/experiment-lifecycle.md. It only builds the dict; ArtifactWriter saves it.

WHERE IT SITS IN THE WORKFLOW
    RunSupervisor.start() saves it with outcome null; when the child has exited, finish() fills in
    the outcome and it is saved again. The supervisor does this, not the child, because a crashed
    or killed child can't write anything, and those runs need a manifest too.

ON THE FRONTEND
    The MANIFEST entry in the experiment's artifact list.
"""

import hashlib
import json
from datetime import UTC, datetime
from typing import Any

from mlsl_worker.core.contracts import RunRequest
from mlsl_worker.core.environment import Provenance

MANIFEST_VERSION = 1  # bump when the structure changes, so old files stay readable


class RunManifest:
    def __init__(
        self, request: RunRequest, resolved_config: dict[str, Any], provenance: Provenance
    ) -> None:
        self._request = request
        self._config = resolved_config
        self._provenance = provenance
        self._started_at = datetime.now(UTC)
        self._completed_at: datetime | None = None
        self._outcome: dict[str, Any] | None = None  # None = still running

    def finish(self, status: str, exit_code: int, failure_reason: str | None = None) -> None:
        self._completed_at = datetime.now(UTC)
        self._outcome = {
            "status": status,
            "exitCode": exit_code,
            "failureReason": failure_reason,
        }

    def to_dict(self) -> dict[str, Any]:
        completed = self._completed_at
        return {
            "manifestVersion": MANIFEST_VERSION,
            "experimentId": str(self._request.experiment_id),
            "module": {"key": self._request.module_key, "version": self._request.module_version},
            "code": {
                "gitCommit": self._provenance.git_commit,
                "gitDirty": self._provenance.git_dirty,
            },
            "config": self._config,
            "resolvedConfigSha256": self._config_hash(),
            "workload": self._request.workload,
            "seed": self._request.seed,
            "environment": self._provenance.environment,
            "timestamps": {
                "startedAt": self._started_at.isoformat(),
                "completedAt": completed.isoformat() if completed else None,
            },
            "outcome": self._outcome,
        }

    # Sorted keys, no spaces: the same config always gives the same hash. "resolved" because the
    # backend's configSha256 covers the config as submitted, before defaults were filled in.
    def _config_hash(self) -> str:
        canonical = json.dumps(self._config, sort_keys=True, separators=(",", ":"))
        return hashlib.sha256(canonical.encode("utf-8")).hexdigest()
