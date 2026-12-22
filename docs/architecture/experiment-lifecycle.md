# Experiment Lifecycle

## 1. State machine

```mermaid
stateDiagram-v2
    [*] --> CREATED : POST /api/experiments (draft=true)
    [*] --> QUEUED  : POST /api/experiments (default)
    CREATED --> QUEUED : submit
    CREATED --> CANCELLED : cancel
    QUEUED --> RUNNING : worker reports run.started
    QUEUED --> CANCELLED : cancel (not yet dispatched, or worker confirms)
    QUEUED --> FAILED : dispatch rejected permanently / dispatch timeout
    RUNNING --> COMPLETED : run.completed
    RUNNING --> FAILED : run.failed / heartbeat timeout
    RUNNING --> CANCELLED : run.cancelled (after cancel request)
    COMPLETED --> [*]
    FAILED --> [*]
    CANCELLED --> [*]
```

| State | Meaning | Terminal |
|---|---|---|
| `CREATED` | Saved and validated, not yet eligible to run (a draft) | no |
| `QUEUED` | Eligible; waiting for the scheduler, or dispatched but the worker hasn't started it yet (`dispatched_at` set) | no |
| `RUNNING` | Worker confirmed the child process started | no |
| `COMPLETED` | Child exited 0 and all events were ingested | yes |
| `FAILED` | Error in research code, worker crash, dispatch failure, or heartbeat lost; `failure_reason` set | yes |
| `CANCELLED` | User cancelled; worker confirmed the child was stopped (or it never started) | yes |

### Design decisions
- **The transition table lives in one place**: `ExperimentStatus` (Java enum) exposes
  `canTransitionTo(target)`. `Experiment.transitionTo(...)` enforces it and throws
  `IllegalStateTransitionException`. No service sets `status` directly.
- **Terminal states are final.** A rerun creates a *new* experiment with `rerun_of_id` pointing at the original.
- **Cancellation is a request, not a state.** `POST /cancel` sets `cancel_requested_at`; the state becomes
  `CANCELLED` only once the worker confirms (or immediately if the experiment was never dispatched).
  This avoids a "CANCELLING" state and keeps the state set exactly as specified.
- **Every transition is recorded** in `experiment_status_transitions` (from, to, at, reason): an audit trail
  and a debugging aid.
- **Optimistic locking** (`version` column, JPA `@Version`) prevents two writers (scheduler, ingestion,
  cancel endpoint, watchdog) from silently overwriting each other's transitions.

## 2. Immutability and reproducibility

Once an experiment leaves `CREATED`, these fields are **immutable**: `implementation_id`,
`implementation_version`, `config`, `workload_snapshot`, `seed`. A rerun copies them verbatim.

### Seeds
One user-facing `seed` (int64). The worker derives every RNG from it deterministically:
`random.seed`, `numpy.random.default_rng(seed)` (passed explicitly, never the global NumPy RNG),
`torch.manual_seed`. Workload generation and the system under test get *independent* child streams
(`numpy.random.SeedSequence(seed).spawn(2)`) so changing the system doesn't change the workload.

### Reproducibility manifest (`artifacts/<id>/manifest.json`)
Written by the supervisor at start (`outcome: null`) and finalised once the child has exited, so crashed and
cancelled runs have one too. Stored as an artifact of kind `MANIFEST`; the second write updates the same row.

```json
{
  "manifestVersion": 1,
  "experimentId": "0f8c…",
  "module": { "key": "paged_attention.block_manager", "version": "0.1.0" },
  "code": { "gitCommit": "a1b2c3d", "gitDirty": false },
  "config": { "...": "fully resolved config incl. defaults" },
  "resolvedConfigSha256": "…canonical JSON hash of config above…",
  "workload": { "generator": "poisson_requests", "params": { "...": "..." } },
  "seed": 42,
  "environment": {
    "workerVersion": "0.1.0", "python": "3.12.2", "platform": "macOS-27.0-arm64", "machine": "arm64",
    "cpuModel": "Apple M1", "logicalCpus": 8, "memoryBytes": 8589934592,
    "packages": { "numpy": "2.5.5", "torch": "2.15.0", "scipy": "1.18.1", "pydantic": "2.14.4" },
    "torch": { "numThreads": 4, "mpsAvailable": true },
    "device": "mps",
    "envVars": { "OMP_NUM_THREADS": "4", "PYTHONHASHSEED": "0" },
    "powerSource": "AC"
  },
  "timestamps": { "startedAt": "…", "completedAt": "…" },
  "outcome": { "status": "COMPLETED", "exitCode": 0, "failureReason": null }
}
```

`gitDirty` covers the worker's source only, and is `null` when there is no git repository (Docker).
`gitDirty: true` must be visible in the UI: results from uncommitted code are not reproducible.

## 3. Scheduling

`ExperimentScheduler` runs every `mlsl.scheduler.poll-interval`:
1. Ask the worker `GET /v1/health` → `availableSlots`. If 0 or unreachable, do nothing.
2. In a transaction: select the oldest `QUEUED` experiment with `dispatched_at IS NULL`
   `FOR UPDATE SKIP LOCKED LIMIT 1`; set `dispatched_at = now()`.
3. Outside the transaction: `POST /v1/runs`. On `202`, done. On connection error, clear `dispatched_at`
   (retry next tick, with `dispatch_attempts` incremented). On `4xx` (e.g. unknown module), → `FAILED`.

Why not hold the transaction during the HTTP call? Holding DB locks/connections across network I/O is a
classic way to exhaust the connection pool. Claim → commit → call → record result.

## 4. Failure detection (watchdog)

The worker sends a `run.heartbeat` event at least every 10 s per running experiment. `ExperimentWatchdog`
marks `RUNNING` experiments whose `last_heartbeat_at` is older than `mlsl.watchdog.heartbeat-timeout` as
`FAILED` (`failure_reason = HEARTBEAT_TIMEOUT`). It also fails `QUEUED` experiments whose `dispatched_at`
is older than the timeout but never started (`DISPATCH_TIMEOUT`). Before failing, it may call
`GET /v1/runs/{id}` to reconcile: the worker may know the run finished and only the callback was lost.

## 5. Failure reasons (enum, stored as text)
`MODULE_ERROR` · `INVALID_CONFIG` · `WORKER_UNAVAILABLE` · `DISPATCH_REJECTED` · `DISPATCH_TIMEOUT` ·
`HEARTBEAT_TIMEOUT` · `CHILD_CRASHED` · `OUT_OF_MEMORY` · `INTERNAL_ERROR`
