"""``python -m mlsl_worker``: start the worker HTTP server."""

import uvicorn

from mlsl_worker.app.main import create_app
from mlsl_worker.core.config import get_settings
from mlsl_worker.core.logging import configure_logging


def main() -> None:
    settings = get_settings()  # fails fast here if required env vars are missing
    configure_logging(settings.log_level)
    uvicorn.run(
        create_app(settings),
        host="0.0.0.0",  # all interfaces: must be reachable from the backend container in compose
        port=settings.worker_port,
        log_config=None,  # keep our JSON logging instead of Uvicorn's default config
    )


if __name__ == "__main__":
    main()
