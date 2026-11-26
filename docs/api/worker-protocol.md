# Backend ⇄ Worker Protocol (v1)

Two directions, both HTTP/JSON:

| Direction | Base | Purpose |
|---|---|---|
| Backend → Worker | `WORKER_BASE_URL` + `/v1/**` | Commands: health, list modules, dispatch, query, cancel |
| Worker → Backend | `BACKEND_BASE_URL` + `/internal/v1/**` | Events: run lifecycle, logs, metrics, artifacts, heartbeats |

Both directions send header `X-Worker-Token: <WORKER_SHARED_SECRET>`. The receiving side rejects a
missing or wrong token with 401. This is not real security (no TLS, single shared secret); it prevents
accidental cross-talk and documents the trust boundary. `/internal/**` must never be proxied to the browser.

The worker's Pydantic models in `mlsl_worker/core/contracts.py` and the backend's records in
`execution/client/dto` + `execution/ingest/dto` are **two implementations of this one document**. Change
the document first. Field names are camelCase on the wire (Pydantic `alias_generator=to_camel`).

---

## 1. Commands (Backend → Worker)

### `GET /v1/health` → 200
```json
{ "status": "UP", "workerVersion": "0.1.0", "gitCommit": "a1b2c3d",
  "maxConcurrentRuns": 1, "activeRuns": 0, "availableSlots": 1,
  "devices": ["cpu", "mps"] }
```

### `GET /v1/modules` → 200
```json
[{ "moduleKey": "paged_attention.block_manager", "version": "0.1.0", "paperSlug": "paged-attention",
   "name": "KV-cache block manager", "description": "...",
   "supportedDevices": ["cpu"], "configSchema": { "...": "Pydantic model_json_schema()" } },
 { "moduleKey": "diagnostics.dummy", "version": "0.1.0", "paperSlug": null, "...": "..." }]
```

### `POST /v1/runs` → 202 | 400 | 404 | 409 | 503
```json
{ "experimentId": "…uuid…",
  "moduleKey": "paged_attention.block_manager", "moduleVersion": "0.1.0",
  "config": { ... }, "workload": { "generator": "...", "params": { ... } },
  "seed": 42, "device": "cpu" }
```
| Status | Meaning | Backend reaction |
|---|---|---|
| 202 | Accepted; child will be spawned | wait for `run.started` |
| 400 | Config invalid for module | FAILED / `INVALID_CONFIG` |
| 404 | Unknown module or version | FAILED / `DISPATCH_REJECTED` |
| 409 | `experimentId` already known to worker | treat as accepted (idempotent dispatch) |
| 503 | No free slot | un-claim, retry later |

Response 202: `{ "experimentId": "…", "acceptedAt": "…" }`.

### `GET /v1/runs/{experimentId}` → 200 | 404
`{ "experimentId": "…", "state": "RUNNING|SUCCEEDED|FAILED|CANCELLED", "pid": 4242, "lastSeq": 311, "exitCode": null }`
Used by the watchdog to reconcile. Worker keeps finished-run records in memory for a bounded time (e.g. 1 h).

### `POST /v1/runs/{experimentId}/cancel` → 202 | 404
Worker sends `SIGTERM` to the child, waits a grace period (5 s), then `SIGKILL`; then emits `run.cancelled`.

---

## 2. Events (Worker → Backend)

### `POST /internal/v1/runs/{experimentId}/events` → 204 | 401 | 404 | 409
```json
{ "events": [
  { "seq": 1, "type": "run.started", "ts": "…",
    "data": { "pid": 4242, "gitCommit": "a1b2c3d", "gitDirty": false, "environment": { ... } } },
  { "seq": 2, "type": "log", "ts": "…",
    "data": { "level": "INFO", "logger": "paged_attention", "message": "allocated 512 blocks", "fields": {} } },
  { "seq": 3, "type": "metric", "ts": "…",
    "data": { "name": "kv.utilization", "value": 0.82, "unit": "ratio",
              "evidenceClass": "SIMULATED", "step": 17, "tags": { "block_size": 16 } } },
  { "seq": 4, "type": "artifact", "ts": "…",
    "data": { "kind": "MANIFEST", "relativePath": "manifest.json", "contentType": "application/json",
              "sizeBytes": 2048, "sha256": "…" } },
  { "seq": 5, "type": "run.heartbeat", "ts": "…", "data": { "progress": 0.4 } },
  { "seq": 6, "type": "run.completed", "ts": "…", "data": { "exitCode": 0 } }
]}
```

Event types: `run.started`, `run.heartbeat`, `log`, `metric`, `artifact`, `run.completed`,
`run.failed` (`data: { reason, message, exitCode }`), `run.cancelled`.

### Delivery semantics: at-least-once, in order, idempotent
- `seq` is assigned by the **supervisor**, starting at 1, strictly increasing per experiment.
- The supervisor sends batches **sequentially** (never two in flight for one run) and retries a failed batch
  with exponential backoff (0.5 s, 1 s, 2 s … max 30 s) until 2xx or 401/404.
- The backend, in **one transaction**: reads `experiments.last_event_seq` (row locked), skips events with
  `seq <= last_event_seq`, applies the rest in order, updates `last_event_seq`. Therefore a retried batch
  that was actually committed the first time is harmless.
- A gap (`first new seq > last_event_seq + 1`) → 409; the worker must resend from `last_event_seq + 1`
  (response body `{ "expectedSeq": n }`). This should never happen with sequential sending, but the check
  turns a silent data-loss bug into a loud one.
- Batching: flush when 100 events are buffered **or** 500 ms elapsed **or** a lifecycle event occurs.

### Child ⇄ supervisor (inside the worker; not HTTP)
The child writes one JSON object per line (NDJSON) to a dedicated pipe (its stdout). Human-readable
stderr is captured into the run log too. The child does **not** assign `seq`, the supervisor does, so a
crashing child cannot corrupt ordering. Exit code 0 = success; non-zero without a prior `run.failed`
→ supervisor emits `run.failed` with `CHILD_CRASHED` (or `OUT_OF_MEMORY` if killed by signal 9 and RSS was near the limit).

## 3. Versioning
Breaking changes bump the path (`/v2`). Additive fields are allowed in v1; both sides ignore unknown
fields (Jackson `FAIL_ON_UNKNOWN_PROPERTIES=false`, which is Spring's default; Pydantic `extra="ignore"`).
