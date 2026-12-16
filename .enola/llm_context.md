# Architecture Snapshot

## Repository Map

64 modules, 578 symbols, grouped by area. Every module is in `facts.jsonl`, or query_facts(kind="module").

| Area | Modules | Symbols | Languages |
|------|---------|---------|-----------|
| `backend` | 33 | 374 | java |
| `frontend` | 14 | 136 | typescript |
| `worker` | 16 | 41 | python |
| `.github` | 1 | 27 | typescript |

Largest modules:
- `backend/src/main/java/com/mlsystemslab/experiment/domain` — 104 symbols (java)
- `backend/src/main/java/com/mlsystemslab/catalog/domain` — 49 symbols (java)
- `backend/src/main/java/com/mlsystemslab/telemetry/domain` — 42 symbols (java)
- `frontend/src/components/common` — 28 symbols (typescript)
- `.github/modernize/.runtime/agent-hooks` — 27 symbols (typescript)
- `backend/src/main/java/com/mlsystemslab/shared/web` — 24 symbols (java)
- `backend/src/test/java/com/mlsystemslab/experiment/domain` — 22 symbols (java)
- `backend/src/main/java/com/mlsystemslab/experiment/service` — 21 symbols (java)
- `backend/src/test/java/com/mlsystemslab/experiment/service` — 21 symbols (java)
- `frontend/src/pages` — 21 symbols (typescript)
- `frontend/src/theme` — 17 symbols (typescript)
- `worker/src/mlsl_worker/core` — 14 symbols (python)
- `backend/src/main/java/com/mlsystemslab/telemetry/service` — 13 symbols (java)
- `frontend/src/services` — 13 symbols (typescript)
- `frontend/src/hooks` — 11 symbols (typescript)
- `worker/src/mlsl_worker/execution` — 11 symbols (python)
- `backend/src/main/java/com/mlsystemslab/experiment/web/dto` — 10 symbols (java)
- `frontend/src/components/layout` — 10 symbols (typescript)
- `backend/src/main/java/com/mlsystemslab/catalog/service` — 9 symbols (java)
- `backend/src/main/java/com/mlsystemslab/experiment/web` — 9 symbols (java)

## Extraction Quality

- Files parsed: **149** / 347 seen (19 file(s) + 23 directory tree(s) skipped by ignore globs)
- Parse errors: 0

## Architecture Pattern

**Architecture pattern: spring-layered** (confidence: 82%)

Recognised spring-layered from directory names: 24 of 28 java modules classified — 48% of this repository's 58 modules, 23 of them in layers that carry a direction (the rest are wiring, which is named but not ordered). Of 49 imports between ordered layers, 32 run inward and 17 against it (65% obey the order); the 17 are reported separately below.

Layer mapping:
- module "backend/src/main/java/com/mlsystemslab/artifact/domain" maps to layer "entity"
- module "backend/src/main/java/com/mlsystemslab/artifact/repository" maps to layer "repository"
- module "backend/src/main/java/com/mlsystemslab/artifact/service" maps to layer "service"
- module "backend/src/main/java/com/mlsystemslab/artifact/web" maps to layer "controller"
- module "backend/src/main/java/com/mlsystemslab/artifact/web/dto" maps to layer "controller"
- module "backend/src/main/java/com/mlsystemslab/catalog/domain" maps to layer "entity"
- module "backend/src/main/java/com/mlsystemslab/catalog/repository" maps to layer "repository"
- module "backend/src/main/java/com/mlsystemslab/catalog/service" maps to layer "service"
- module "backend/src/main/java/com/mlsystemslab/catalog/web" maps to layer "controller"
- module "backend/src/main/java/com/mlsystemslab/catalog/web/dto" maps to layer "controller"
- module "backend/src/main/java/com/mlsystemslab/execution/client/dto" maps to layer "dto"
- module "backend/src/main/java/com/mlsystemslab/execution/ingest/dto" maps to layer "dto"
- … and 12 more (query_insights(explainer="layers") for all)

## How to Add a Feature

This code is laid out as **spring-layered**. A dependency runs from an outer layer to an inner one, so a feature is built inward:

1. **controller** — e.g. `backend/src/main/java/com/mlsystemslab/artifact/web`
2. **dto** — e.g. `backend/src/main/java/com/mlsystemslab/execution/client/dto`
3. **repository, service** — e.g. `backend/src/main/java/com/mlsystemslab/artifact/repository`
4. **entity** — e.g. `backend/src/main/java/com/mlsystemslab/artifact/domain`

Outside that order: config — classified, but in no dependency direction, so nothing that touches them is a layer violation.

## Entry Points

- **main**: `worker/src/mlsl_worker/__main__.main` (worker/src/mlsl_worker/__main__.py)
- **route** GET `/api/...` (frontend/src/services/http-client.ts)
- **route** GET `/api/experiments/{id}/logs` (backend/src/main/java/com/mlsystemslab/telemetry/web/TelemetryController.java)
- **route** GET `/api/experiments/{id}/metrics` (backend/src/main/java/com/mlsystemslab/telemetry/web/TelemetryController.java)
- **route** GET `/api/experiments/{id}` (backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java)
- **route** GET `/api/experiments` (backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java)
- **route** GET `/api/papers/{slug}/modules` (backend/src/main/java/com/mlsystemslab/catalog/web/PaperController.java)
- **route** GET `/api/papers/{slug}` (backend/src/main/java/com/mlsystemslab/catalog/web/PaperController.java)
- **route** GET `/api/papers` (backend/src/main/java/com/mlsystemslab/catalog/web/PaperController.java)
- **route** GET `/v1/health` (worker/src/mlsl_worker/app/routes/health.py)
- **route** GET `/v1/modules` (worker/src/mlsl_worker/app/routes/modules.py)
- **route** POST `/api/experiments/{id}/cancel` (backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java)
- **route** POST `/api/experiments/{id}/rerun` (backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java)
- **route** POST `/api/experiments/{id}/submit` (backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java)
- **route** POST `/api/experiments` (backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java)

## Routes

| Method | Path | File | Type |
|--------|------|------|------|
| GET | `/api/...` | `frontend/src/services/http-client.ts` |  |
| POST | `/api/experiments` | `backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java` |  |
| GET | `/api/experiments` | `backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java` |  |
| GET | `/api/experiments/{id}` | `backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java` |  |
| POST | `/api/experiments/{id}/cancel` | `backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java` |  |
| GET | `/api/experiments/{id}/logs` | `backend/src/main/java/com/mlsystemslab/telemetry/web/TelemetryController.java` |  |
| GET | `/api/experiments/{id}/metrics` | `backend/src/main/java/com/mlsystemslab/telemetry/web/TelemetryController.java` |  |
| POST | `/api/experiments/{id}/rerun` | `backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java` |  |
| POST | `/api/experiments/{id}/submit` | `backend/src/main/java/com/mlsystemslab/experiment/web/ExperimentController.java` |  |
| GET | `/api/papers` | `backend/src/main/java/com/mlsystemslab/catalog/web/PaperController.java` |  |
| GET | `/api/papers/{slug}` | `backend/src/main/java/com/mlsystemslab/catalog/web/PaperController.java` |  |
| GET | `/api/papers/{slug}/modules` | `backend/src/main/java/com/mlsystemslab/catalog/web/PaperController.java` |  |
| GET | `/v1/health` | `worker/src/mlsl_worker/app/routes/health.py` |  |
| GET | `/v1/modules` | `worker/src/mlsl_worker/app/routes/modules.py` |  |

## Storage

| Name | Kind | Operation | File |
|------|------|-----------|------|
| `backend/src/main/java/com/mlsystemslab/catalog/domain.Implementation` | entity |  | `backend/src/main/java/com/mlsystemslab/catalog/domain/Implementation.java` |
| `backend/src/main/java/com/mlsystemslab/catalog/domain.Paper` | entity |  | `backend/src/main/java/com/mlsystemslab/catalog/domain/Paper.java` |
| `backend/src/main/java/com/mlsystemslab/experiment/domain.Experiment` | entity |  | `backend/src/main/java/com/mlsystemslab/experiment/domain/Experiment.java` |
| `backend/src/main/java/com/mlsystemslab/experiment/domain.ExperimentStatusTransition` | entity |  | `backend/src/main/java/com/mlsystemslab/experiment/domain/ExperimentStatusTransition.java` |
| `backend/src/main/java/com/mlsystemslab/experiment/domain.Workload` | entity |  | `backend/src/main/java/com/mlsystemslab/experiment/domain/Workload.java` |
| `backend/src/main/java/com/mlsystemslab/telemetry/domain.ExperimentLog` | entity |  | `backend/src/main/java/com/mlsystemslab/telemetry/domain/ExperimentLog.java` |
| `backend/src/main/java/com/mlsystemslab/telemetry/domain.ExperimentMetric` | entity |  | `backend/src/main/java/com/mlsystemslab/telemetry/domain/ExperimentMetric.java` |

## Dependency Rules

62 internal module dependencies. The modules that reach furthest; traverse() or query_facts(kind="dependency") for the edges themselves.

| Module | Depends on |
|--------|------------|
| `backend/src/test/java/com/mlsystemslab/experiment/service` | 7 modules |
| `backend/src/main/java/com/mlsystemslab/experiment/service` | 6 modules |
| `backend/src/main/java/com/mlsystemslab/telemetry/service` | 5 modules |
| `frontend/src` | 5 modules |
| `worker/src/mlsl_worker/app` | 5 modules |
| `backend/src/main/java/com/mlsystemslab/catalog/service` | 4 modules |
| `backend/src/main/java/com/mlsystemslab/experiment/web` | 4 modules |
| `frontend/src/components` | 4 modules |
| `backend/src/main/java/com/mlsystemslab/telemetry/web` | 3 modules |
| `backend/src/main/java/com/mlsystemslab/catalog/web` | 2 modules |
| `backend/src/test/java/com/mlsystemslab` | 2 modules |
| `worker/src` | 2 modules |
| `worker/src/mlsl_worker` | 2 modules |
| `backend/src/main/java/com/mlsystemslab/catalog/repository` | 1 modules |
| `backend/src/main/java/com/mlsystemslab/experiment/domain` | 1 modules |
| `backend/src/main/java/com/mlsystemslab/experiment/repository` | 1 modules |
| `backend/src/main/java/com/mlsystemslab/experiment/web/dto` | 1 modules |
| `backend/src/main/java/com/mlsystemslab/shared/web` | 1 modules |
| `backend/src/main/java/com/mlsystemslab/telemetry/repository` | 1 modules |
| `backend/src/main/java/com/mlsystemslab/telemetry/web/dto` | 1 modules |
| `backend/src/test/java/com/mlsystemslab/experiment/domain` | 1 modules |
| `frontend/src/features` | 1 modules |
| `frontend/src/services` | 1 modules |
| `worker/src/mlsl_worker/app/routes` | 1 modules |

## Critical Modules

| Module | Fan-In | Fan-Out | Criticality |
|--------|--------|---------|-------------|
| `backend/src/main/java/com/mlsystemslab/experiment/domain` | 20 | 1 | high |
| `backend/src/test/java/com/mlsystemslab/experiment/service` | 0 | 17 | high |
| `backend/src/main/java/com/mlsystemslab/experiment/service` | 1 | 15 | high |
| `backend/src/main/java/com/mlsystemslab/telemetry/service` | 2 | 14 | high |
| `backend/src/main/java/com/mlsystemslab/experiment/web/dto` | 11 | 3 | high |
| `backend/src/main/java/com/mlsystemslab/shared/web` | 13 | 1 | high |
| `backend/src/main/java/com/mlsystemslab/catalog/domain` | 10 | 0 | high |
| `backend/src/main/java/com/mlsystemslab/telemetry/domain` | 10 | 0 | high |
| `backend/src/main/java/com/mlsystemslab/catalog/service` | 1 | 8 | medium |
| `backend/src/main/java/com/mlsystemslab/catalog/repository` | 5 | 3 | medium |

## Risk Zones

- **Cyclic dependency detected (2 modules)** (confidence: 100%): The following modules form a dependency cycle: frontend/src/components/common -> frontend/src/components/layout -> frontend/src/components/common. This can cause initialization issues, make refactoring harder, and indicates tight coupling.
- **Cyclic dependency detected (3 modules)** (confidence: 100%): The following modules form a dependency cycle: worker/src/mlsl_worker -> worker/src/mlsl_worker/app -> worker/src/mlsl_worker/app/routes -> worker/src/mlsl_worker. This can cause initialization issues, make refactoring harder, and indicates tight coupling.
- **Cyclic dependency detected (2 modules)** (confidence: 100%): The following modules form a dependency cycle: worker/src/mlsl_worker/diagnostics -> worker/src/mlsl_worker/execution -> worker/src/mlsl_worker/diagnostics. This can cause initialization issues, make refactoring harder, and indicates tight coupling.
- **Layer violation: service -> controller (spring-layered)** (confidence: 80%): Module "backend/src/main/java/com/mlsystemslab/catalog/service" (layer: service, level 1) imports module "backend/src/main/java/com/mlsystemslab/catalog/web/dto" (layer: controller, level 3). Inner layers should not depend on outer layers.
- **Layer violation: service -> controller (spring-layered)** (confidence: 80%): Module "backend/src/main/java/com/mlsystemslab/catalog/service" (layer: service, level 1) imports module "backend/src/main/java/com/mlsystemslab/shared/web" (layer: controller, level 3). Inner layers should not depend on outer layers.
- **Layer violation: service -> controller (spring-layered)** (confidence: 80%): Module "backend/src/main/java/com/mlsystemslab/experiment/service" (layer: service, level 1) imports module "backend/src/main/java/com/mlsystemslab/experiment/web/dto" (layer: controller, level 3). Inner layers should not depend on outer layers.
- **Layer violation: service -> controller (spring-layered)** (confidence: 80%): Module "backend/src/main/java/com/mlsystemslab/experiment/service" (layer: service, level 1) imports module "backend/src/main/java/com/mlsystemslab/shared/web" (layer: controller, level 3). Inner layers should not depend on outer layers.
- **Layer violation: service -> controller (spring-layered)** (confidence: 80%): Module "backend/src/main/java/com/mlsystemslab/telemetry/service" (layer: service, level 1) imports module "backend/src/main/java/com/mlsystemslab/shared/web" (layer: controller, level 3). Inner layers should not depend on outer layers.
- **Layer violation: service -> controller (spring-layered)** (confidence: 80%): Module "backend/src/main/java/com/mlsystemslab/telemetry/service" (layer: service, level 1) imports module "backend/src/main/java/com/mlsystemslab/telemetry/web/dto" (layer: controller, level 3). Inner layers should not depend on outer layers.

---

*Generated at 2026-12-16T16:07:17Z in 504.637375ms. 1637 facts, 54 insights.*
