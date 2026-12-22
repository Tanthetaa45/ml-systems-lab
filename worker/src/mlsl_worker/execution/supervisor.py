"""Supervises ONE child process: spawn it, turn its output into events, decide how it ended.

WHAT THIS FILE IS FOR
    RunSupervisor owns one experiment's child process from spawn to exit. It writes the RunRequest
    to the child's stdin, reads the child's stdout (NDJSON events) and stderr (log lines) on two
    threads, hands everything to the run's EventForwarder (which assigns seq), and when the child
    exits publishes exactly one terminal event: run.completed, run.failed or run.cancelled.
    Cancel = SIGTERM to the child's process group, then SIGKILL after the grace period.

WHERE IT SITS IN THE WORKFLOW
    POST /v1/runs -> RunManager.submit() -> RunSupervisor.start() -> child.py runs the module
    -> _pump_events / _pump_stderr -> EventForwarder.publish() -> backend (Step 4).
    POST /v1/runs/{id}/cancel -> RunManager.cancel() -> RunSupervisor.cancel().
    GET /v1/runs/{id} -> RunSupervisor.status().

ON THE FRONTEND
    The terminal event decides the badge on the experiment page: COMPLETED, CANCELLED, or FAILED
    with its reason (MODULE_ERROR / CHILD_CRASHED / ...) in the red failure box. stderr lines show
    up in the live log tail under the logger "child.stderr".
"""

import contextlib
import json
import os
import signal
import subprocess
import sys
import threading
import time
from pathlib import Path
from typing import IO, Any

from mlsl_worker.artifacts.writer import MANIFEST_NAME, ArtifactKind, ArtifactWriter
from mlsl_worker.core.contracts import RunRequest, RunState, RunStatus
from mlsl_worker.core.environment import Provenance
from mlsl_worker.core.manifest import RunManifest
from mlsl_worker.execution.event_forwarder import EventForwarder

CHILD_MODULE = "mlsl_worker.execution.child"  # started as: python -m <this> <artifact-dir>


# One instance per run. The forwarder is passed in (dependency injection), so tests can give it a
# forwarder with a fake transport.
class RunSupervisor:
    def __init__(
        self,
        request: RunRequest,
        forwarder: EventForwarder,
        *,
        artifact_dir: Path,
        resolved_config: dict[str, Any],
        provenance: Provenance,
        cancel_grace_seconds: float,
    ) -> None:
        self._request = request
        self._forwarder = forwarder
        self._artifact_dir = artifact_dir
        self._provenance = provenance
        self._manifest = RunManifest(request, resolved_config, provenance)
        self._artifacts = ArtifactWriter(artifact_dir, self._emit)
        self._cancel_grace_seconds = cancel_grace_seconds
        self._lock = threading.Lock()  # guards _state / _exit_code against status() readers
        self._state: RunState = "RUNNING"
        self._exit_code: int | None = None
        # The child's own run.failed, held back until exit so the exit code can be added to it.
        self._child_failure: dict[str, Any] | None = None
        self._cancel_requested = threading.Event()
        self._done = threading.Event()  # child exited and the outcome is known
        self._settled = threading.Event()  # ...and every event has been handed to the backend
        self._process: subprocess.Popen[str] | None = None
        self.finished_at: float | None = None  # time.monotonic() at exit; RunManager forgets
        # finished runs after the retention period using this.

    # Holds a slot until the child has exited (not until its events are delivered).
    @property
    def is_active(self) -> bool:
        return not self._done.is_set()

    def start(self) -> None:
        # sys.executable = this same Python, so the child has the worker's venv and packages.
        # start_new_session: the child gets its own process group, so cancel can signal the child
        # AND anything it started (e.g. PyTorch helper processes) at once.
        self._process = subprocess.Popen(
            [sys.executable, "-m", CHILD_MODULE, str(self._artifact_dir)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            start_new_session=True,
        )
        assert self._process.stdin is not None
        self._process.stdin.write(self._request.model_dump_json(by_alias=True))
        self._process.stdin.close()  # closing is what lets the child's stdin.read() return
        self._forwarder.start()
        # seq 1. On the backend this moves the experiment QUEUED -> RUNNING.
        self._forwarder.publish(
            "run.started",
            {
                "pid": self._process.pid,
                "gitCommit": self._provenance.git_commit,
                "gitDirty": self._provenance.git_dirty,
                "environment": self._provenance.environment,
            },
        )
        self._save_manifest()  # outcome null: if the whole worker dies, this copy remains
        # Watch the child in the background so POST /v1/runs can answer 202 immediately.
        threading.Thread(
            target=self._supervise, name=f"supervisor-{self._request.experiment_id}", daemon=True
        ).start()

    # Polite stop (SIGTERM) now; a second thread escalates to SIGKILL after the grace period.
    def cancel(self) -> None:
        if not self.is_active or self._process is None:
            return
        self._cancel_requested.set()
        self._signal(signal.SIGTERM)
        threading.Thread(target=self._kill_after_grace, daemon=True).start()

    # True once the run has ended AND its events are delivered (False on timeout).
    def wait(self, timeout: float | None = None) -> bool:
        return self._settled.wait(timeout)

    # GET /v1/runs/{id}: what the backend watchdog reconciles against.
    def status(self) -> RunStatus:
        with self._lock:
            return RunStatus(
                experiment_id=self._request.experiment_id,
                state=self._state,
                pid=self._process.pid if self._process else None,
                last_seq=self._forwarder.last_seq,
                exit_code=self._exit_code,
            )

    # Two reader threads, one per pipe: reading only one could let the other fill its ~64 KB buffer,
    # which blocks the child on its next write and freezes the run (a deadlock).
    def _supervise(self) -> None:
        assert self._process is not None and self._process.stdout and self._process.stderr
        readers = [
            threading.Thread(target=self._pump_events, args=(self._process.stdout,), daemon=True),
            threading.Thread(target=self._pump_stderr, args=(self._process.stderr,), daemon=True),
        ]
        for reader in readers:
            reader.start()
        exit_code = self._process.wait()
        for reader in readers:
            reader.join()  # make sure every last line is processed before deciding the outcome
        self._finish(exit_code)

    def _pump_events(self, stream: IO[str]) -> None:
        for line in stream:
            try:
                event = json.loads(line)
                event_type, data = str(event["type"]), dict(event["data"])
            except (ValueError, KeyError, TypeError):  # not our JSON: log it, don't crash
                self._log("unparseable child output: " + line.strip(), "WARNING")
                continue
            if event_type == "run.failed":
                self._child_failure = data  # published by _finish, with the exit code added
            else:
                self._forwarder.publish(event_type, data, event.get("ts"))

    # Tracebacks and stray print()s become "log" events in the run log.
    def _pump_stderr(self, stream: IO[str]) -> None:
        for line in stream:
            if line.strip():
                self._log(line.rstrip(), "INFO", logger="child.stderr")

    # Exactly one terminal event per run; the first matching rule wins:
    #   cancel requested -> CANCELLED | exit 0 -> SUCCEEDED | child said run.failed -> FAILED with
    #   its reason | any other non-zero exit (os._exit, kill -9, segfault) -> FAILED/CHILD_CRASHED
    def _finish(self, exit_code: int) -> None:
        state: RunState
        data: dict[str, Any]
        if self._cancel_requested.is_set():
            state = "CANCELLED"
            event_type, data = "run.cancelled", {"exitCode": exit_code}
        elif exit_code == 0:
            state, event_type, data = "SUCCEEDED", "run.completed", {"exitCode": 0}
        elif self._child_failure is not None:
            state, event_type = "FAILED", "run.failed"
            data = {**self._child_failure, "exitCode": exit_code}
        else:
            state, event_type = "FAILED", "run.failed"
            data = {
                "reason": "CHILD_CRASHED",
                "message": f"child process exited with code {exit_code}",
                "exitCode": exit_code,
            }
        # Before the terminal event, so the final manifest is listed when the run shows as finished.
        self._manifest.finish(
            "COMPLETED" if state == "SUCCEEDED" else state, exit_code, data.get("reason")
        )
        self._save_manifest()
        self._forwarder.publish(event_type, data)
        with self._lock:
            self._state = state
            self._exit_code = exit_code
        self.finished_at = time.monotonic()
        self._done.set()  # slot is free from here on
        # Last: close() blocks until every event is delivered (or the backend rejects them), which
        # may take long if the backend is down; the slot is already free by then.
        self._forwarder.close()
        self._settled.set()

    # A full disk must not stop the run from being reported as finished: log it and carry on.
    def _save_manifest(self) -> None:
        try:
            self._artifacts.write_json(
                MANIFEST_NAME, self._manifest.to_dict(), kind=ArtifactKind.MANIFEST
            )
        except (OSError, ValueError) as e:
            self._log(f"could not write {MANIFEST_NAME}: {e}", "WARNING")

    # _done.wait returns True as soon as the child ends; only a child still alive gets SIGKILL.
    def _kill_after_grace(self) -> None:
        if not self._done.wait(self._cancel_grace_seconds):
            self._signal(signal.SIGKILL)

    def _signal(self, sig: signal.Signals) -> None:
        assert self._process is not None
        # The child may already be gone: that's fine, not an error.
        with contextlib.suppress(ProcessLookupError):
            os.killpg(self._process.pid, sig)

    # Same shape as the child's emit (EmitFn), so the same ArtifactWriter class works here.
    def _emit(self, event_type: str, data: dict[str, Any]) -> None:
        self._forwarder.publish(event_type, data)

    def _log(self, message: str, level: str, logger: str = "supervisor") -> None:
        self._forwarder.publish(
            "log", {"level": level, "logger": logger, "message": message, "fields": {}}
        )
