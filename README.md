# ML Systems Lab

A research engineering platform for implementing, running, measuring and comparing ideas from
ML-systems papers, built to run on an Apple Silicon laptop and to say honestly what each number means.

| Paper | Venue | What we build first (CPU-first) |
|---|---|---|
| PagedAttention | SOSP '23 | KV-cache block manager: block tables, refcounting, copy-on-write, prefix caching, fragmentation analysis |
| ZeRO | SC '20 | Partitioned optimizer/gradient/parameter state across processes; memory & communication accounting |
| Orca | OSDI '22 | Discrete-event serving simulator: iteration-level vs request-level scheduling |
| TVM | OSDI '18 | Tiny graph compiler: IR, constant folding, fusion, memory planning, CPU executor |
| FlexGen | ICML '23 | Offloading cost model, LP policy search, zig-zag schedule simulation, 4-bit quantization |

Every metric is tagged `MEASURED_CPU`, `MEASURED_MPS`, `SIMULATED`, `ANALYTICAL` or `PAPER_REPORTED`.
See [measurement taxonomy](docs/architecture/measurement-taxonomy.md).

## Architecture (one paragraph)
React SPA → Spring Boot modular monolith (catalog, experiment lifecycle, scheduling, telemetry,
artifacts; PostgreSQL is both system of record and job queue) → Python FastAPI worker that runs each
experiment in its own child process and streams ordered, idempotent events back. Details:
[docs/architecture/overview.md](docs/architecture/overview.md).

## Quick start (development)
Prerequisites: JDK 25, Node 22+, Python 3.12, Docker Desktop.
```bash
cp .env.example .env                         # then edit secrets
./infrastructure/scripts/check-dev-env.sh
make db-up                                   # Postgres on localhost:5433
make backend-run                             # :8080
make worker-venv && make worker-run          # :8000 (native, so MPS is available)
make frontend-install && make frontend-dev   # :5173
```
Everything in containers (CPU only): `docker compose --profile full up --build`.

## Repository layout
```
frontend/        React + TS + Vite + Tailwind + shadcn/ui + TanStack Query + Recharts
backend/         Java 25, Spring Boot 4, JPA, Flyway, Testcontainers
worker/          Python 3.12, FastAPI, Pydantic, NumPy/SciPy/PyTorch; research code in src/mlsl_worker/papers/
infrastructure/  database notes, dev scripts
docs/            architecture, API contracts, research write-ups, implementation guides, roadmap
experiments/     version-controlled experiment specs (reproducible run definitions)
artifacts/       runtime outputs (git-ignored)
```

## Status
Roadmap: [docs/milestones/roadmap.md](docs/milestones/roadmap.md).

| Milestone | State |
|---|---|
| 1 Foundation | Done: monorepo, Docker Compose, Flyway schema, CI, dev scripts |
| 2a Backend core | Done: catalog API, experiment API and state machine, telemetry API |
| 2b Worker & pipeline | In progress: Steps 1–3 done, Step 4 (event ingestion) next |
| 3–9 Papers, dashboard, release | Not started (frontend dashboard largely built ahead of time) |

### What works today
**Backend** (Spring Boot, 73 tests against a real Postgres in Testcontainers)
- Papers and implementations: `GET /api/papers`, `/api/papers/{slug}`, `/api/implementations`.
- Experiments: create (draft or queued), submit, cancel, rerun, list with filters and paging, detail
  with full status history. Every status change goes through one state machine
  (`CREATED → QUEUED → RUNNING → COMPLETED | FAILED | CANCELLED`) and is recorded.
- Telemetry: `GET /api/experiments/{id}/logs` (tail by seq, level filter) and `/metrics`.
- Worker client: talks to the worker with the shared `X-Worker-Token`, and syncs the worker's module
  list into the `implementations` table on startup and on a schedule.

**Worker** (FastAPI, 42 tests, ruff + mypy strict clean)
- Module registry and `GET /v1/modules`, with each module's config JSON Schema. Includes
  `diagnostics.dummy`, a module that can sleep, fail, crash or hang on purpose.
- Runs: `POST /v1/runs`, `GET /v1/runs/{id}`, `POST /v1/runs/{id}/cancel`. Each run executes in
  its own child process; cancel sends SIGTERM, then SIGKILL after a grace period.
- Events (logs, metrics, heartbeats, lifecycle) get a strictly increasing `seq` and are delivered to
  the backend in order, at least once, in batches, with retries and gap recovery.

**Frontend** (React, Vitest)
- Instrument-panel style UI: landing page, dashboard, paper library and detail, experiments table,
  schema-driven new-experiment form, experiment detail with logs and metric charts, compare view.
  It reads the real API; live runs appear once the pipeline is finished (end of 2b).

**Docs**: architecture, worker protocol, measurement taxonomy, and a LaTeX/TikZ handbook in
`docs/report/`.

### Next
2b Step 4: backend receives worker events (`POST /internal/v1/runs/{id}/events`).
Step 5: scheduler and watchdog. Step 6: run manifest and artifacts. After that, pressing Run on the
dummy experiment goes end to end.

### Running the checks
```bash
cd backend && ./gradlew build                     # needs Docker running
cd worker && .venv/bin/pytest -m "not benchmark" && .venv/bin/ruff check src tests && .venv/bin/mypy
cd frontend && npm test && npm run lint && npm run typecheck
```
