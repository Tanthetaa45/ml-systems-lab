"""``python -m mlsl_worker``: start the worker HTTP server.

WHAT THIS FILE IS FOR
    The worker's entry point (the Python twin of MlSystemsLabApplication.java). Running the package
    as a module executes this file: load settings, set up JSON logging, start Uvicorn.

WHERE IT SITS IN THE WORKFLOW
    ``make worker-run`` -> ``python -m mlsl_worker`` -> main() below
    -> get_settings() reads env vars / repo .env (stops here if a required value is missing)
    -> configure_logging() -> uvicorn.run(app) listens on :8000
    -> the backend calls GET /v1/health now, and POST /v1/runs etc. in Milestone 2b.
    Uvicorn is the HTTP *server*; FastAPI (create_app) is the *application* it calls
    (the same split as Tomcat and Spring MVC).

ON THE FRONTEND
    Nothing directly; the frontend only talks to the backend, which talks to this worker.
"""

import uvicorn

from mlsl_worker.app.main import create_app
from mlsl_worker.core.config import get_settings
from mlsl_worker.core.logging import configure_logging


def main() -> None:
    settings = get_settings()  # fails fast here if required env vars are missing
    configure_logging(settings.log_level)  # every log line becomes one JSON object
    uvicorn.run(
        create_app(settings),  # build the FastAPI app with these settings
        host="0.0.0.0",  # all interfaces: must be reachable from the backend container in compose
        port=settings.worker_port,  # WORKER_PORT, default 8000
        log_config=None,  # keep our JSON logging instead of Uvicorn's default config
    )


# Only run when executed directly (python -m mlsl_worker), not when imported (e.g. by tests).
if __name__ == "__main__":
    main()
