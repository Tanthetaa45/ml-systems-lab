import json
import logging

from mlsl_worker.core.logging import JsonFormatter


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
    record.__dict__.update(extra)
    return record


def test_formats_one_json_object_with_core_fields() -> None:
    payload = json.loads(JsonFormatter().format(_record()))
    assert payload["level"] == "INFO"
    assert payload["logger"] == "mlsl.test"
    assert payload["message"] == "allocated 512 blocks"
    assert payload["ts"].endswith("+00:00")


def test_extra_fields_become_top_level_keys() -> None:
    payload = json.loads(JsonFormatter().format(_record(experiment_id="abc", block_size=16)))
    assert payload["experiment_id"] == "abc"
    assert payload["block_size"] == 16
    assert "pathname" not in payload  # standard LogRecord attributes are not leaked
