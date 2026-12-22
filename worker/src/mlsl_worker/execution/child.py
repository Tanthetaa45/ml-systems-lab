"""The child process: runs ONE experiment and reports everything as NDJSON on stdout.

WHAT THIS FILE IS FOR
    Research code runs here, in its own process, never inside the worker's server. A crash, a hang
    or os._exit() in a module can only kill this child; the worker survives and reports it.
    EventChannel writes each event as one JSON line; ChildRunner finds the module, checks the
    config, builds the ExperimentContext (seeded RNG) and calls module.run().

WHERE IT SITS IN THE WORKFLOW
    RunSupervisor (Step 3c) starts ``python -m mlsl_worker.execution.child <artifact-dir>`` and
    writes the RunRequest JSON to stdin -> main() -> ChildRunner.run() -> ctx.log / ctx.metrics /
    ctx.heartbeat -> EventChannel.emit -> one line on stdout -> supervisor adds a seq ->
    EventForwarder -> backend. The exit code (0 / 1 / 2) tells the supervisor how the run ended;
    success itself is never reported by the child.

ON THE FRONTEND
    Every line written here ends up on the experiment page: metric events as charts and summary
    cards, log events and stderr as the live log tail, run.failed as the red failure box.
"""

import json
import os
import sys
import traceback
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, TextIO

import numpy as np

from mlsl_worker.artifacts.writer import MANIFEST_NAME, ArtifactWriter
from mlsl_worker.core.contracts import RunRequest
from mlsl_worker.core.errors import InvalidConfigError, UnknownModuleError
from mlsl_worker.execution.module import ExperimentContext
from mlsl_worker.execution.registry import ModuleRegistry
from mlsl_worker.metrics.recorder import MetricRecorder

# Exit codes the supervisor interprets. Anything else (e.g. 3 from os._exit, -9 from kill -9)
# without a prior run.failed means the child crashed -> CHILD_CRASHED.
EXIT_OK = 0
EXIT_MODULE_ERROR = 1  # module.run() raised
EXIT_REJECTED = 2  # unknown module or invalid config: the module never started


# The child's only way to talk to the supervisor. No seq here: the supervisor assigns it, so a
# crashing child can never corrupt the ordering.
class EventChannel:
    def __init__(self, stream: TextIO) -> None:
        self._stream = stream

    def emit(self, event_type: str, data: dict[str, Any]) -> None:
        event: dict[str, Any] = {
            "type": event_type,
            "ts": datetime.now(UTC).isoformat(),
            "data": data,
        }
        self._stream.write(json.dumps(event, default=str) + "\n")
        self._stream.flush()  # send now, not when the buffer fills: events must arrive live

    # Keeps the real stdout pipe for events only and points fd 1 / sys.stdout at stderr, so a stray
    # print() in research code lands in the run log instead of corrupting the event stream.
    @classmethod
    def claim_stdout(cls) -> "EventChannel":
        events = os.fdopen(os.dup(sys.stdout.fileno()), "w", encoding="utf-8", buffering=1)
        os.dup2(sys.stderr.fileno(), sys.stdout.fileno())
        sys.stdout = sys.stderr
        return cls(events)


class ChildRunner:
    def __init__(self, registry: ModuleRegistry, channel: EventChannel) -> None:
        self._registry = registry
        self._channel = channel

    def run(self, request: RunRequest, artifact_dir: Path) -> int:
        # Checked again here although the worker checked before spawning: cheap insurance.
        try:
            module_class = self._registry.get(request.module_key, request.module_version)
            config = self._registry.validate_config(module_class, request.config)
        except UnknownModuleError as e:
            return self._fail("DISPATCH_REJECTED", str(e), EXIT_REJECTED)
        except InvalidConfigError as e:
            return self._fail("INVALID_CONFIG", str(e), EXIT_REJECTED)

        artifact_dir.mkdir(parents=True, exist_ok=True)  # <ARTIFACT_ROOT>/<experiment-id>/
        # rng is built from the seed: the same seed gives the same metric values.
        ctx = ExperimentContext(
            experiment_id=request.experiment_id,
            seed=request.seed,
            device=request.device,
            workload=request.workload,
            rng=np.random.default_rng(request.seed),
            artifact_dir=artifact_dir,
            metrics=MetricRecorder(self._channel.emit),
            artifacts=ArtifactWriter(artifact_dir, self._channel.emit, reserved=[MANIFEST_NAME]),
            emit=self._channel.emit,
        )
        try:
            module_class().run(config, ctx)
        except Exception as e:
            traceback.print_exc()  # to stderr -> captured into the run log by the supervisor
            return self._fail("MODULE_ERROR", f"{type(e).__name__}: {e}", EXIT_MODULE_ERROR)
        return EXIT_OK

    def _fail(self, reason: str, message: str, exit_code: int) -> int:
        self._channel.emit("run.failed", {"reason": reason, "message": message})
        return exit_code


# argv[1] = artifact folder; the RunRequest arrives as JSON on stdin.
def main(argv: list[str]) -> int:
    channel = EventChannel.claim_stdout()
    request = RunRequest.model_validate_json(sys.stdin.read())
    return ChildRunner(ModuleRegistry(), channel).run(request, Path(argv[1]))


if __name__ == "__main__":
    sys.exit(main(sys.argv))
