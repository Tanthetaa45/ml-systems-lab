# ADR-0006: One child process per run in the worker
**Status:** Accepted · **Date:** 2026-11-26

**Decision.** The FastAPI supervisor spawns `python -m mlsl_worker.execution.child <run-dir>` per run and
communicates via an NDJSON pipe.

**Why.** Killable cancellation, crash/OOM isolation, attributable resource measurement, and no GIL
contention with the HTTP server. `multiprocessing` with fork is unsafe once PyTorch/threads are initialised
(and macOS defaults to *spawn* anyway); an explicit subprocess makes the boundary obvious.

**Cost.** ~1–2 s interpreter + torch import per run. Acceptable for runs measured in seconds or more, and
it happens before measurement starts.
