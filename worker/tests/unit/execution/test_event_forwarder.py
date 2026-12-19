"""EventForwarder: seq numbering, batching, retries, gap recovery. No processes, no network.

WHAT THIS FILE IS FOR
    Pins the delivery rules of worker-protocol.md §2 using RecordingTransport (conftest.py) as a
    fake backend that can be scripted to fail, report a gap or reject.

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest. If seq numbering or retries break, these fail before the
    backend ever sees duplicated or missing events.

ON THE FRONTEND
    Nothing: test only. (What it protects: no missing or doubled points on the metric charts.)
"""

import time
from uuid import uuid4

from tests.conftest import RecordingTransport

from mlsl_worker.execution.event_forwarder import EventForwarder, SendOutcome, SendResult

RUN = uuid4()


def _forwarder(transport: RecordingTransport) -> EventForwarder:
    forwarder = EventForwarder(RUN, transport, initial_backoff=0.001, max_backoff=0.01)
    forwarder.start()
    return forwarder


def test_seq_starts_at_one_and_increases() -> None:
    transport = RecordingTransport()
    forwarder = _forwarder(transport)
    for i in range(5):
        forwarder.publish("log", {"message": str(i)})
    forwarder.close(timeout=5)
    assert [e.seq for e in transport.events(RUN)] == [1, 2, 3, 4, 5]
    assert forwarder.last_seq == 5


def test_batches_never_exceed_max_size() -> None:
    transport = RecordingTransport()
    forwarder = _forwarder(transport)
    for i in range(250):
        forwarder.publish("metric", {"value": i})
    forwarder.close(timeout=5)
    assert all(len(b) <= EventForwarder.MAX_BATCH for _, b in transport.batches)
    assert len(transport.events(RUN)) == 250


def test_lifecycle_event_is_sent_without_waiting_for_the_timer() -> None:
    transport = RecordingTransport()
    forwarder = _forwarder(transport)
    forwarder.publish("run.started", {"pid": 1})
    for _ in range(100):  # up to 1 s, but should arrive well before the 0.5 s flush timer
        if transport.batches:
            break
        time.sleep(0.01)
    assert transport.types(RUN) == ["run.started"]
    forwarder.close(timeout=5)


def test_failed_batch_is_retried_until_accepted() -> None:
    retry = SendResult(SendOutcome.RETRY)
    transport = RecordingTransport([retry, retry])
    forwarder = _forwarder(transport)
    forwarder.publish("run.started", {})
    forwarder.close(timeout=5)
    assert len(transport.batches) == 3  # two failures, then success
    assert transport.types(RUN) == ["run.started"]


def test_gap_answer_resends_from_the_expected_seq() -> None:
    transport = RecordingTransport([SendResult(SendOutcome.GAP, expected_seq=1)])
    forwarder = _forwarder(transport)
    forwarder.publish("run.started", {})
    forwarder.close(timeout=5)
    assert [e.seq for e in transport.batches[1][1]] == [1]


def test_rejected_run_stops_delivery() -> None:
    transport = RecordingTransport([SendResult(SendOutcome.REJECTED)])
    forwarder = _forwarder(transport)
    forwarder.publish("run.started", {})
    time.sleep(0.05)
    forwarder.publish("run.completed", {})  # published after the rejection: never sent
    forwarder.close(timeout=5)
    assert len(transport.batches) == 1  # no retry and no later batch after 401/404
