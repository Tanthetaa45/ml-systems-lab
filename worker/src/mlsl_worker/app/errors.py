"""Turns the worker's own exceptions into the HTTP status codes of worker-protocol.md §1.

WHAT THIS FILE IS FOR
    The single place where a WorkerError becomes an HTTP answer (the Python twin of the backend's
    GlobalExceptionHandler). Routes contain no try/except: they let RunManager raise, and this
    handler picks the status code from STATUS_BY_ERROR. A new error class needs one new line here.

WHERE IT SITS IN THE WORKFLOW
    RunManager.submit() raises -> FastAPI calls _handle_worker_error -> e.g. 503
    -> backend scheduler reacts per protocol §1: 400 INVALID_CONFIG, 404 DISPATCH_REJECTED,
    409 treat as accepted, 503 un-claim and retry later.

ON THE FRONTEND
    400 carries {field, message} errors (same shape as the backend's ApiError), so the failure box
    can say which config field was wrong.
"""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from mlsl_worker.core.errors import (
    InvalidConfigError,
    NoFreeSlotError,
    RunAlreadyExistsError,
    RunNotFoundError,
    UnknownModuleError,
    WorkerError,
)

# Error class -> status code, straight from protocol §1.
STATUS_BY_ERROR: dict[type[WorkerError], int] = {
    InvalidConfigError: 400,
    UnknownModuleError: 404,
    RunNotFoundError: 404,
    RunAlreadyExistsError: 409,
    NoFreeSlotError: 503,
}


# First matching class wins (isinstance also matches subclasses); unknown WorkerError -> 500.
async def _handle_worker_error(_: Request, exc: Exception) -> JSONResponse:
    status = next((code for kind, code in STATUS_BY_ERROR.items() if isinstance(exc, kind)), 500)
    body: dict[str, object] = {"message": str(exc)}
    if isinstance(exc, InvalidConfigError):
        body["errors"] = exc.errors
    return JSONResponse(status_code=status, content=body)


# Registered for the BASE class, so every WorkerError subclass is caught.
def install_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(WorkerError, _handle_worker_error)
