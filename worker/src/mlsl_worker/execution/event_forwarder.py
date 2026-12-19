"""Delivers one run's events to the backend: seq numbers, batching, retries.

WHAT THIS FILE IS FOR
    The worker -> backend half of docs/api/worker-protocol.md §2. EventForwarder numbers every event
    of a run (seq 1, 2, 3, ...), groups them into batches and sends the batches one at a time,
    retrying with exponential backoff until the backend has them. EventTransport is the "how to
    send" abstraction: HttpEventTransport talks to the real backend, tests use a recording fake.

WHERE IT SITS IN THE WORKFLOW
    child NDJSON line -> RunSupervisor (Step 3c) -> EventForwarder.publish() (seq assigned)
    -> background thread _loop() -> HttpEventTransport.send()
    -> backend POST /internal/v1/runs/{id}/events (Step 4) -> experiment_logs / experiment_metrics.
    Delivery is at-least-once and in order; the backend skips seqs it already has.

ON THE FRONTEND
    Why the experiment page updates live: metric points and log lines arrive in batches about
    every half second, and status changes (RUNNING, COMPLETED, FAILED) immediately.
"""

import logging
import threading
import time
from abc import ABC, abstractmethod
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from enum import Enum
from typing import Any
from uuid import UUID

import httpx

from mlsl_worker.core.config import Settings
from mlsl_worker.core.contracts import EventBatch, RunEvent

log = logging.getLogger(__name__)

TOKEN_HEADER = "X-Worker-Token"  # the protocol's shared-secret header, both directions
# Events that change the experiment's status: sent at once instead of waiting for the timer.
LIFECYCLE_EVENTS = frozenset({"run.started", "run.completed", "run.failed", "run.cancelled"})


# Every backend answer, reduced to what the forwarder should do next.
class SendOutcome(Enum):
    ACCEPTED = "accepted"  # 2xx: move on
    GAP = "gap"  # 409 {expectedSeq}: resend from that seq
    REJECTED = "rejected"  # 401 / 404: retrying cannot help, stop
    RETRY = "retry"  # 5xx or backend unreachable: wait, then try again


@dataclass(frozen=True, slots=True)
class SendResult:
    outcome: SendOutcome
    expected_seq: int | None = None  # only set for GAP


# Abstraction: the forwarder only needs "something that can send a batch".
class EventTransport(ABC):
    @abstractmethod
    def send(self, experiment_id: UUID, events: Sequence[RunEvent]) -> SendResult: ...

    def close(self) -> None:  # noqa: B027  (optional hook, default: nothing to release)
        pass


# The real transport: HTTP to the backend.
class HttpEventTransport(EventTransport):
    def __init__(self, client: httpx.Client) -> None:
        self._client = client

    # One client for the whole worker: base URL, token header and timeout set once, and
    # connections are reused between batches.
    @classmethod
    def from_settings(cls, settings: Settings) -> "HttpEventTransport":
        client = httpx.Client(
            base_url=str(settings.backend_base_url),
            headers={TOKEN_HEADER: settings.worker_shared_secret.get_secret_value()},
            timeout=10.0,
        )
        return cls(client)

    def send(self, experiment_id: UUID, events: Sequence[RunEvent]) -> SendResult:
        # by_alias -> camelCase keys; mode="json" -> datetimes become ISO-8601 text.
        body = EventBatch(events=list(events)).model_dump(mode="json", by_alias=True)
        try:
            response = self._client.post(f"/internal/v1/runs/{experiment_id}/events", json=body)
        except httpx.HTTPError as e:  # connection refused, timeout, ...: never raise, retry
            log.warning(
                "event delivery failed", extra={"experimentId": str(experiment_id), "error": str(e)}
            )
            return SendResult(SendOutcome.RETRY)
        if response.is_success:
            return SendResult(SendOutcome.ACCEPTED)
        if response.status_code == 409:
            return SendResult(SendOutcome.GAP, response.json().get("expectedSeq"))
        if response.status_code in (401, 404):
            return SendResult(SendOutcome.REJECTED)
        return SendResult(SendOutcome.RETRY)

    def close(self) -> None:
        self._client.close()


# One forwarder per run. publish() is called by the supervisor's reader threads; a background
# thread does the (slow) HTTP work so publish() never waits on the network.
class EventForwarder:
    MAX_BATCH = 100  # protocol: flush at 100 events ...
    FLUSH_INTERVAL_SECONDS = 0.5  # ... or after 500 ms ... (or on a lifecycle event)

    def __init__(
        self,
        experiment_id: UUID,
        transport: EventTransport,
        *,
        initial_backoff: float = 0.5,
        max_backoff: float = 30.0,
    ) -> None:
        self._experiment_id = experiment_id
        self._transport = transport
        self._initial_backoff = initial_backoff
        self._max_backoff = max_backoff
        self._history: list[RunEvent] = []  # every event of the run (needed to resend on 409)
        self._next_index = 0  # first event the backend has not confirmed yet
        self._urgent = False  # "send now" flag set by publish()
        self._closed = False
        self._rejected = False
        # Condition = a lock + "sleep until another thread notifies me".
        self._cond = threading.Condition()
        # daemon: this thread never keeps the worker process alive on exit.
        self._thread = threading.Thread(
            target=self._loop, name=f"forwarder-{experiment_id}", daemon=True
        )

    def start(self) -> None:
        self._thread.start()

    # seq n sits at index n-1, so the number of events so far is the last seq (GET /v1/runs/{id}).
    @property
    def last_seq(self) -> int:
        with self._cond:
            return len(self._history)

    # The ONLY place a seq is assigned: 1, 2, 3, ... with no gaps. Under the lock because the
    # stdout and stderr reader threads publish at the same time.
    def publish(
        self, event_type: str, data: dict[str, Any], ts: datetime | None = None
    ) -> RunEvent:
        with self._cond:
            event = RunEvent(
                seq=len(self._history) + 1,
                type=event_type,
                ts=ts or datetime.now(UTC),  # the child's own timestamp when it has one
                data=data,
            )
            self._history.append(event)
            if event_type in LIFECYCLE_EVENTS or self._pending() >= self.MAX_BATCH:
                self._urgent = True
                self._cond.notify()  # wake _loop now instead of at the next 0.5 s tick
            return event

    # No more events will come: send what is left, then let the thread end.
    def close(self, timeout: float | None = None) -> None:
        with self._cond:
            self._closed = True
            self._cond.notify()
        if self._thread.is_alive():
            self._thread.join(timeout)

    def _pending(self) -> int:
        return len(self._history) - self._next_index

    # Background thread: wait for a reason to send, take up to 100 events, send them.
    def _loop(self) -> None:
        while True:
            with self._cond:
                self._cond.wait_for(
                    lambda: self._urgent or self._closed or self._pending() >= self.MAX_BATCH,
                    timeout=self.FLUSH_INTERVAL_SECONDS,
                )
                self._urgent = False
                batch = (
                    []
                    if self._rejected
                    else self._history[self._next_index : self._next_index + self.MAX_BATCH]
                )
                finished = self._closed and not batch
            if finished:
                return
            if batch:
                self._deliver(batch)  # outside the lock: the network must not block publish()

    # Sends ONE batch until the backend has decided about it. Never two batches in flight per run,
    # so the order is always kept.
    def _deliver(self, batch: list[RunEvent]) -> None:
        delay = self._initial_backoff
        while True:
            result = self._transport.send(self._experiment_id, batch)
            if result.outcome is SendOutcome.ACCEPTED:
                with self._cond:
                    self._next_index = batch[-1].seq  # seq n is at index n-1 -> next is index n
                return
            if result.outcome is SendOutcome.GAP:
                with self._cond:
                    # Backend says "expected seq k": resend from index k-1 (clamped to history).
                    expected = result.expected_seq or batch[0].seq
                    self._next_index = min(max(expected - 1, 0), len(self._history))
                    self._urgent = True
                return
            if result.outcome is SendOutcome.REJECTED:
                log.error(
                    "backend rejected events; dropping them",
                    extra={"experimentId": str(self._experiment_id)},
                )
                with self._cond:
                    self._rejected = True
                return
            time.sleep(delay)  # RETRY: 0.5 s, 1, 2, 4, ... capped at 30 s
            delay = min(delay * 2, self._max_backoff)
