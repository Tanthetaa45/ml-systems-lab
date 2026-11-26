# File Map: What Every Empty File Is For

Every source file in the repo was created **empty**. This is the index of what goes in each and which
milestone introduces it. Detailed specs live in the milestone guides.

## Backend: `backend/src/main/java/com/mlsystemslab/`

| File | Kind | Purpose | M |
|---|---|---|---|
| `MlSystemsLabApplication.java` | class | `@SpringBootApplication` entry point; enables `@ConfigurationPropertiesScan`, scheduling | 1 |
| `shared/config/ClockConfig.java` | `@Configuration` | Exposes a UTC `java.time.Clock` bean so time is injectable and testable | 1 |
| `shared/config/WorkerClientConfig.java` | `@Configuration` | Builds the `RestClient` for the worker (base URL, timeouts, token header) | 2b |
| `shared/web/ApiError.java` | — | Optional: field-error record used inside Problem Details | 2a |
| `shared/web/GlobalExceptionHandler.java` | `@RestControllerAdvice` | Maps exceptions → RFC 9457 `ProblemDetail` | 2a |
| `shared/web/ResourceNotFoundException.java` | exception | → 404 | 2a |
| `catalog/domain/Paper.java`, `Implementation.java` | `@Entity` | Tables `papers`, `implementations` | 2a |
| `catalog/repository/*Repository.java` | Spring Data interfaces | Queries for catalog | 2a |
| `catalog/service/CatalogService.java` | service | Read papers/modules, map to DTOs | 2a |
| `catalog/service/ImplementationSyncService.java` | service | Pull `/v1/modules` from worker, upsert implementations | 2b |
| `catalog/web/PaperController.java` + `dto/*` | controller + records | `/api/papers/**` | 2a |
| `experiment/domain/ExperimentStatus.java` | enum | 6 states + `canTransitionTo`, `isTerminal` | 2a |
| `experiment/domain/IllegalStateTransitionException.java` | exception | → 409 | 2a |
| `experiment/domain/Experiment.java` | `@Entity` aggregate | Fields per schema; `transitionTo(...)` enforcing the state machine; `@Version` | 2a |
| `experiment/domain/ExperimentStatusTransition.java` | `@Entity` | Audit row | 2a |
| `experiment/domain/Workload.java` | `@Entity` | Workload template | 2a |
| `experiment/repository/*` | Spring Data | incl. the `SKIP LOCKED` claim query | 2a/2b |
| `experiment/service/ExperimentService.java` | service | create, submit, cancel, rerun, get, list | 2a |
| `experiment/service/ExperimentScheduler.java` | `@Scheduled` | Claim + dispatch loop | 2b |
| `experiment/service/ExperimentWatchdog.java` | `@Scheduled` | Heartbeat/dispatch timeouts | 2b |
| `experiment/web/ExperimentController.java` + `dto/*` | controller + records | `/api/experiments/**` | 2a |
| `execution/client/WorkerProperties.java` | `@ConfigurationProperties` record | Binds `mlsl.worker.*` with validation | 1 |
| `execution/client/WorkerClient.java` | component | Typed calls: health, modules, dispatch, status, cancel | 2b |
| `execution/client/WorkerUnavailableException.java` | exception | Connection failures / 5xx | 2b |
| `execution/client/dto/*` | records | Wire DTOs per `worker-protocol.md` §1 | 2b |
| `execution/ingest/WorkerEventController.java` | controller | `POST /internal/v1/runs/{id}/events`, token check | 2b |
| `execution/ingest/RunEventIngestionService.java` | service | Transactional, idempotent, ordered event application | 2b |
| `execution/ingest/dto/RunEventBatch.java`, `RunEvent.java` | records | Wire DTOs per `worker-protocol.md` §2 | 2b |
| `telemetry/domain/*` | entities/enums | `ExperimentMetric`, `ExperimentLog`, `EvidenceClass`, `LogLevel` | 2a |
| `telemetry/repository/*`, `service/*` | | Persist and query metrics/logs | 2a/2b |
| `telemetry/web/TelemetryController.java` + `dto/*` | controller | `/api/experiments/{id}/metrics`, `/logs` | 2a |
| `artifact/domain/Artifact.java`, `ArtifactKind.java` | entity/enum | | 2b |
| `artifact/storage/ArtifactStorage.java` | interface | `open(experimentId, relativePath)`; future S3 impl | 2b |
| `artifact/storage/LocalFileSystemArtifactStorage.java` | impl | Root dir + **path traversal protection** | 2b |
| `artifact/service/ArtifactService.java`, `web/*` | | List + stream downloads | 2b |

**Tests** (`backend/src/test/java/com/mlsystemslab/`): `support/PostgresIntegrationTest.java` (M1, base
class with a Testcontainers Postgres + `@ServiceConnection`), `MlSystemsLabApplicationTests.java` (M1,
context loads), `experiment/domain/ExperimentStatusTest.java` (M2a, full transition matrix),
`experiment/service/ExperimentServiceIntegrationTest.java` (M2a), `execution/ingest/RunEventIngestionServiceTest.java` (M2b: duplicates, gaps, ordering).

**Migrations:** `src/main/resources/db/migration/` is empty on purpose. Do not create an empty `V1__*.sql`:
Flyway would apply and checksum it, and editing it later would break startup.

## Worker: `worker/src/mlsl_worker/`

| File | Purpose | M |
|---|---|---|
| `__main__.py` | `python -m mlsl_worker` → start Uvicorn with settings | 1 |
| `core/config.py` | `Settings(BaseSettings)`: ports, backend URL, secret, max runs, artifact root | 1 |
| `core/logging.py` | JSON-lines logging formatter + `configure_logging()` | 1 |
| `core/device.py` | `available_devices()`, `resolve_device(requested) -> ResolvedDevice` (records fallback) | 1 |
| `app/main.py` | `create_app(settings) -> FastAPI` (app factory) | 1 |
| `app/dependencies.py` | FastAPI dependencies: settings, run manager, token verification | 1/2b |
| `app/routes/health.py` | `GET /v1/health` | 1 |
| `app/routes/modules.py` | `GET /v1/modules` | 2b |
| `app/routes/runs.py` | `POST /v1/runs`, `GET /v1/runs/{id}`, `POST …/cancel` | 2b |
| `core/contracts.py` | Pydantic models for every wire message in `worker-protocol.md` | 2b |
| `core/errors.py` | Exception hierarchy (`UnknownModuleError`, `InvalidConfigError`, …) | 2b |
| `core/seeding.py` | `seed_everything(seed)`, `spawn_rngs(seed, n)` | 2b |
| `core/environment.py` | Capture python/platform/packages/torch/git/power info | 2b |
| `core/manifest.py` | Build/write the reproducibility manifest | 2b |
| `execution/module.py` | `ExperimentModule` Protocol, `ExperimentContext`, `ModuleDescriptor` | 2b |
| `execution/registry.py` | Module key → class; descriptors with JSON Schema | 2b |
| `execution/run_manager.py` | Spawns/tracks/cancels child processes; capacity | 2b |
| `execution/child.py` | Child entry point: load spec, seed, run module, emit NDJSON events | 2b |
| `execution/event_forwarder.py` | Assign seq, batch, POST with retry/backoff | 2b |
| `metrics/evidence.py` | `EvidenceClass` enum (mirrors Java) | 2b |
| `metrics/recorder.py` | `MetricRecorder` used via context: `scalar()`, `series()` | 2b |
| `metrics/memory.py` | RSS / tracemalloc helpers | 2b |
| `artifacts/writer.py` | Write files under `artifacts/<id>/`, compute sha256, emit artifact events | 2b |
| `benchmarking/timer.py`, `harness.py`, `statistics.py` | Warm-up/repeat harness, MPS sync, median/IQR/bootstrap CI | 2b/3 |
| `workloads/distributions.py`, `request_traces.py` | Seeded length distributions, Poisson arrivals, traces | 3 |
| `diagnostics/dummy_experiment.py` | Controllable module: sleep, emit metrics, fail/hang on demand | 2b |
| `papers/paged_attention/*` | See `docs/research/paged-attention.md` §6 | 3 |
| `papers/{zero,orca,tvm,flexgen}/__init__.py` | Package placeholders; files added at their milestone | 5–8 |

**Tests** (`worker/tests/`): `integration/test_api.py` (M1, health via `TestClient`), `unit/core/*`,
`unit/execution/*`, `unit/benchmarking/*` (M2b), `papers/paged_attention/*` (M3),
`benchmarks/bench_paged_attention.py` (M3, `@pytest.mark.benchmark`, excluded from CI).

## Frontend: `frontend/src/`

| File | Purpose | M |
|---|---|---|
| `main.tsx` | Mount React root; wrap in `QueryClientProvider` + router | 1 |
| `App.tsx` | Optional top-level composition (or omit and use `router.tsx` directly) | 1 |
| `router.tsx` | Route table: `/`, `/papers`, `/papers/:slug`, `/experiments`, `/experiments/new`, `/experiments/:id`, `/compare`, `*` | 1 |
| `services/query-client.ts` | Configured `QueryClient` (retry, staleTime defaults) | 1 |
| `services/http-client.ts` | `fetch` wrapper: JSON, Problem Details → typed `ApiError` | 1 |
| `services/api/papers.ts`, `experiments.ts` | Endpoint functions + query-key factories | 2a/4 |
| `types/api.ts` | TS types mirroring `rest-api.md` | 1→4 |
| `utils/cn.ts` | `cn(...classes)` = `twMerge(clsx(...))`; required by shadcn components | 1 |
| `components/layout/AppShell.tsx` | Sidebar/nav + `<Outlet/>` | 1 |
| `components/common/StatusBadge.tsx`, `EvidenceBadge.tsx` | Experiment status / evidence class pills | 4 |
| `components/ui/` | shadcn-generated primitives (added via `npx shadcn add …` with your approval) | 1+ |
| `pages/*.tsx` | One per route; thin, delegate to `features/*` | 1 (placeholders) → 4 |
| `features/*/` | Feature folders: components + hooks per domain (papers, experiments, metrics, logs, artifacts, comparison) | 4 |
| `test/setup.ts` | Vitest setup: `import '@testing-library/jest-dom/vitest'` | 1 |
