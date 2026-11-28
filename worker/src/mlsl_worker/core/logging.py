"""Structured logging: one JSON object per line on stdout.

WHAT THIS FILE IS FOR
    Makes every log line machine-readable, e.g.
    {"ts": "2026-11-26T06:30:49+00:00", "level": "INFO", "logger": "uvicorn.error",
     "message": "Started server process [37987]"}
    Extra fields passed with ``logger.info("...", extra={"block_size": 16})`` become top-level keys.

WHERE IT SITS IN THE WORKFLOW
    __main__.py calls configure_logging() once at startup -> every logger in the process (ours and
    Uvicorn's) prints through JsonFormatter. In Milestone 2b the same format is captured from each
    experiment's child process and sent to the backend as "log" events -> experiment_logs table.

ON THE FRONTEND (Milestone 4)
    The live log tail on the experiment page shows these lines (ts, level, logger, message).
"""

import json
import logging
import sys
from datetime import UTC, datetime
from typing import Any

# Attributes every LogRecord has; anything else was passed via ``extra=`` and is a structured field.
_STANDARD_ATTRS = frozenset(
    logging.LogRecord("", 0, "", 0, "", None, None).__dict__.keys()
    | {"message", "asctime", "color_message"}  # color_message: Uvicorn's ANSI-coloured duplicate
)


class JsonFormatter(logging.Formatter):
    """Formats a record as ``{"ts", "level", "logger", "message", ...extra fields}``."""

    def format(self, record: logging.LogRecord) -> str:
        # The four fields every line has. record.created is a Unix timestamp -> ISO-8601 in UTC.
        payload: dict[str, Any] = {
            "ts": datetime.fromtimestamp(record.created, tz=UTC).isoformat(),
            "level": record.levelname,  # DEBUG / INFO / WARNING / ERROR (matches Java LogLevel)
            "logger": record.name,
            "message": record.getMessage(),  # message with %-arguments filled in
        }
        # Copy any non-standard attribute (from extra=...) as a structured field.
        for key, value in record.__dict__.items():
            if key not in _STANDARD_ATTRS and not key.startswith("_"):
                payload[key] = value
        # Include the formatted traceback when logging an exception (logger.exception(...)).
        if record.exc_info:
            payload["exc_info"] = self.formatException(record.exc_info)
        # default=str: values JSON can't encode (Path, UUID, ...) are written as text.
        return json.dumps(payload, default=str)


def configure_logging(level: str = "INFO") -> None:
    """Install the JSON formatter on the root logger and route Uvicorn's loggers through it."""
    handler = logging.StreamHandler(sys.stdout)  # write to stdout (12-factor: logs are a stream)
    handler.setFormatter(JsonFormatter())

    # The root logger receives records from every logger that propagates (the default).
    root = logging.getLogger()
    root.handlers.clear()  # remove any earlier handlers so lines aren't printed twice
    root.addHandler(handler)
    root.setLevel(level.upper())

    # Uvicorn installs its own handlers; drop them so its records propagate to the JSON root.
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        uv_logger = logging.getLogger(name)
        uv_logger.handlers.clear()
        uv_logger.propagate = True
