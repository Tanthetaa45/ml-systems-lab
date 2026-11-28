"""ML Systems Lab research execution worker.

WHAT THIS FILE IS FOR
    Marks ``mlsl_worker`` as a Python package and holds its version number in ONE place.

WHERE IT SITS IN THE WORKFLOW
    ``from mlsl_worker import __version__`` is used by the FastAPI app (OpenAPI docs title/version)
    and by ``GET /v1/health`` (``"workerVersion": "0.1.0"``). Later the reproducibility manifest
    records it too, so every result says which worker version produced it.

ON THE FRONTEND
    Not shown yet; the backend reads it from the worker's health response.
"""

__version__ = "0.1.0"  # bump when the worker's behaviour or protocol changes
