"""Unit tests for the JSON log formatter (core/logging.py).

WHAT THIS FILE IS FOR
    Proves every log line is valid JSON with the core fields, that ``extra=`` fields become
    top-level keys, and that Python's internal LogRecord attributes are not leaked.

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest. Matters because in Milestone 2b these lines are parsed and
    forwarded to the backend's experiment_logs table: a malformed line would be lost.

ON THE FRONTEND
    Nothing: test only.
"""

import json
import logging

from mlsl_worker.core.logging import JsonFormatter


# Builds a LogRecord by hand (what logger.info(...) creates internally), plus optional extra fields.
def _record(**extra: object) -> logging.LogRecord:
    record = logging.LogRecord(
        name="mlsl.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="allocated %d blocks",
        args=(512,),
        exc_info=None,
    )
    record.__dict__.update(extra)  # same effect as logger.info(..., extra={...})
    return record


def test_formats_one_json_object_with_core_fields() -> None:
    payload = json.loads(JsonFormatter().format(_record()))  # json.loads fails if not valid JSON
    assert payload["level"] == "INFO"
    assert payload["logger"] == "mlsl.test"
    assert payload["message"] == "allocated 512 blocks"  # %d argument was filled in
    assert payload["ts"].endswith("+00:00")  # timestamp is UTC


def test_extra_fields_become_top_level_keys() -> None:
    payload = json.loads(JsonFormatter().format(_record(experiment_id="abc", block_size=16)))
    assert payload["experiment_id"] == "abc"
    assert payload["block_size"] == 16
    assert "pathname" not in payload  # standard LogRecord attributes are not leaked
