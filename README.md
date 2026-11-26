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
Prerequisites: JDK 25, Maven 3.9+, Node 22+, Python 3.12, Docker Desktop.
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
Milestone 1 (Foundation): scaffolding complete; application code in progress.
See [roadmap](docs/milestones/roadmap.md).
