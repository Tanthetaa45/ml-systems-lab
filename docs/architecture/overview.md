# Architecture Overview

## 1. Goals that drive the design

| Goal | Consequence |
|---|---|
| Research code must outlive the platform | Paper implementations are plain Python packages that never import FastAPI, HTTP or database code. |
| Every number must be honest about where it came from | Every metric carries an **evidence class** ([measurement-taxonomy.md](measurement-taxonomy.md)). |
| Every run must be reproducible | Configs are immutable once queued; each run emits a **reproducibility manifest**. |
| Runs on an M1 MacBook Air today, GPUs later | Device selection is a config value behind a small `device` abstraction; nothing assumes CUDA. |
| One developer, learning as they build | Few moving parts: one Java process, one Python process, one database. No Kafka, Redis or Kubernetes. |

## 2. Components

```mermaid
flowchart LR
    subgraph Browser
        FE[React SPA<br/>Vite · TanStack Query · Recharts]
    end
    subgraph Backend["Spring Boot backend (modular monolith)"]
        CAT[catalog]
        EXP[experiment]
        EXE[execution]
        TEL[telemetry]
        ART[artifact]
    end
    subgraph Worker["Python research worker (FastAPI)"]
        API[app: HTTP API]
        RM[execution: run manager]
        CHILD[[child process<br/>runs one experiment]]
        PAP[papers/* · workloads · benchmarking · metrics]
    end
    DB[(PostgreSQL)]
    FS[/artifacts/ volume/]

    FE -- "REST /api/**" --> Backend
    Backend -- JPA/JDBC --> DB
    EXE -- "dispatch, cancel, health<br/>HTTP /v1/**" --> API
    API --> RM --> CHILD --> PAP
    RM -- "event batches<br/>HTTP /internal/v1/**" --> EXE
    CHILD -- writes --> FS
    ART -- reads --> FS
```

### A. Frontend (`frontend/`)
A single-page app. It **only** talks to the backend's public REST API (`/api/**`) and holds no business
rules beyond presentation and form validation. Live monitoring polls the API using TanStack Query
`refetchInterval` while an experiment is `QUEUED`/`RUNNING`. Polling is simpler than WebSockets/SSE and
adequate at our scale; see ADR-0004.

### B. Backend (`backend/`): the system of record and the orchestrator
A **modular monolith**: one deployable, internally split into modules with explicit boundaries.

| Module | Owns | Must not |
|---|---|---|
| `catalog` | Papers, implementation modules (synced from the worker), config JSON Schemas | Know about runs |
| `experiment` | Experiment aggregate, lifecycle state machine, scheduling, watchdog, rerun | Make HTTP calls directly; it goes through `execution` |
| `execution` | `WorkerClient` (outbound), internal event-ingestion endpoint (inbound) | Contain scheduling policy |
| `telemetry` | Metrics and log persistence and queries | Interpret metrics |
| `artifact` | Artifact metadata, `ArtifactStorage` abstraction, downloads | Generate artifacts |
| `shared` | Error model, clock, cross-cutting config | Depend on any feature module |

Each module uses the same internal layering: `web` (controllers + DTOs) → `service` (transactions,
use-cases) → `domain` (entities, enums, invariants) ← `repository` (Spring Data). Controllers never touch
repositories; entities never leave the service layer (map to DTO records).

**Why a monolith and not microservices?** Strong consistency between "experiment state" and "metrics
received" is trivial inside one database transaction and painful across services. Module boundaries give
us most of the maintainability benefit; we can split later if a real scaling need appears (ADR-0001).

### C. Worker (`worker/`): where research code executes
A FastAPI process (the **supervisor**) plus one **child OS process per run**.

```
mlsl_worker/
  app/          HTTP layer only (routes, request parsing). Thin.
  core/         config, structured logging, protocol contracts (Pydantic), seeding, env capture, manifest
  execution/    ExperimentModule protocol, registry, run manager (spawns/cancels children), event forwarder
  workloads/    reusable workload generators (arrival processes, length distributions)
  benchmarking/ timers, warm-up/repetition harness, statistics (median, IQR, bootstrap CI)
  metrics/      MetricRecorder, evidence classes, memory probes
  artifacts/    writes files into artifacts/<experiment-id>/
  diagnostics/  dummy experiment used to validate the pipeline end to end
  papers/       paged_attention/, zero/, orca/, tvm/, flexgen/  ← pure research code
```

**Dependency rule:** `papers/*` may import `core`, `metrics`, `workloads`, `benchmarking`. They may
**not** import `app` or `execution` internals. A paper module interacts with the platform only through
the `ExperimentContext` object it is handed (record a metric, log, write an artifact, read its config).
This keeps every implementation runnable from a plain `pytest` or a notebook.

**Why a child process per run?**
1. *Cancellation*: Python threads cannot be killed; processes can (`SIGTERM`, then `SIGKILL`).
2. *Isolation*: a segfault or OOM in research code doesn't take down the supervisor.
3. *Clean measurement*: per-run RSS and CPU time are attributable to one process; no state leaks between runs.
4. *The GIL*: the supervisor stays responsive to HTTP while a child is CPU-bound.

### D. PostgreSQL
The single source of truth for metadata, state, metrics and logs. Also serves as the **job queue**:
queued experiments are claimed with `SELECT … FOR UPDATE SKIP LOCKED` (ADR-0003). Large files are *not*
stored in the database; they live on the artifact volume and the DB holds metadata + checksum.

## 3. Communication flow: life of one experiment

```mermaid
sequenceDiagram
    autonumber
    participant U as Browser
    participant B as Backend
    participant D as PostgreSQL
    participant W as Worker (supervisor)
    participant C as Child process

    U->>B: POST /api/experiments {module, config, workload, seed}
    B->>B: validate config against module's JSON Schema
    B->>D: INSERT experiment (QUEUED), transition row
    B-->>U: 201 {id, status: QUEUED}
    loop every poll-interval
        B->>D: claim oldest QUEUED (FOR UPDATE SKIP LOCKED)
    end
    B->>W: GET /v1/health (capacity?)
    B->>W: POST /v1/runs {experimentId, module, config, seed, callback}
    W-->>B: 202 Accepted
    W->>C: spawn child, pass run spec
    C->>C: seed RNGs, capture environment, run module
    C-->>W: events on pipe (log, metric, artifact, progress)
    W->>B: POST /internal/v1/runs/{id}/events [batch, seq…]
    B->>D: status → RUNNING; insert logs/metrics (idempotent by seq)
    U->>B: GET /api/experiments/{id} (polling)
    C->>C: write manifest.json + results
    C-->>W: exit code 0
    W->>B: events [run.completed]
    B->>D: status → COMPLETED, completed_at
```

Failure paths (worker down, lost callback, child crash, cancel) are specified in
[experiment-lifecycle.md](experiment-lifecycle.md) and [../api/worker-protocol.md](../api/worker-protocol.md).

## 4. Ports and processes (local development)

| Process | How it runs in dev | Port |
|---|---|---|
| PostgreSQL | `docker compose up -d postgres` | 5433 → 5432 |
| Backend | `make backend-run` (native JDK 21) | 8080 |
| Worker | `make worker-run` (native venv, so MPS works) | 8000 |
| Frontend | `make frontend-dev` (Vite; proxies `/api` → 8080) | 5173 |

`docker compose --profile full up` runs everything in containers, **CPU only**: Docker Desktop on macOS
runs Linux in a VM with no Metal access, so `torch.backends.mps` is unavailable inside containers.

## 5. Extension points for future GPU backends

- `core/device.py` resolves a requested device (`cpu`, `mps`, later `cuda`) to an available one and
  records what was actually used. A run that asked for `mps` but fell back to `cpu` must say so in its manifest.
- Paper modules separate **policy** (block manager, scheduler, planner: pure Python, device-agnostic) from
  **kernels/storage** (tensor ops). Only the latter needs a CUDA implementation later.
- Evidence class `MEASURED_CUDA` can be added to the enum without schema changes (stored as text + CHECK
  constraint updated by migration).
- The worker protocol already includes worker capabilities in `/v1/health`; a GPU worker can be added and
  the scheduler taught to route by required device.

## 6. Dependency inventory

| Layer | Dependency | Why it is here |
|---|---|---|
| Backend | Spring Boot 4.1 (webmvc, data-jpa, validation, actuator, restclient) | Requested stack; virtual threads for blocking I/O |
| | Flyway | Versioned, reviewable schema migrations |
| | PostgreSQL JDBC | Database driver |
| | Testcontainers | Integration tests against real Postgres (H2 lies about SQL semantics, `jsonb`, `SKIP LOCKED`) |
| Worker | FastAPI + Uvicorn | Worker HTTP API |
| | Pydantic v2 / pydantic-settings | Protocol contracts, module config schemas, env-based settings |
| | httpx | Callbacks to backend with timeouts and retries |
| | NumPy, SciPy, PyTorch | Numerics, statistics, tensors (CPU/MPS) |
| | psutil | RSS, CPU info for metrics and manifests |
| | pytest, hypothesis, ruff, mypy | Tests (incl. property-based), lint/format, static types |
| Frontend | React 19, React Router, TanStack Query, Recharts | Requested stack |
| | Tailwind 4 + shadcn/ui (clsx, tailwind-merge, cva, lucide) | Styling; shadcn copies components into `src/components/ui` |
| | Vitest + Testing Library + jsdom | Component tests |
| Infra | Docker Compose, GitHub Actions | Local stack, CI |
