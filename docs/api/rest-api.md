# Public REST API (Backend `/api/**`)

Consumed by the frontend. JSON, camelCase. Timestamps ISO-8601 UTC (`2026-11-26T10:15:30.123Z`).
IDs are UUID strings, except papers, which use their slug.

## Conventions

### Errors: RFC 9457 Problem Details (`application/problem+json`)
```json
{
  "type": "https://mlsl.dev/problems/validation-error",
  "title": "Request validation failed",
  "status": 400,
  "detail": "config.block_size must be a power of two",
  "instance": "/api/experiments",
  "errors": [{ "field": "config.block_size", "message": "must be a power of two" }]
}
```
| Status | When |
|---|---|
| 400 | Bean Validation failure or config fails module JSON Schema |
| 404 | Unknown paper/experiment/artifact |
| 409 | Illegal state transition (e.g. cancel a COMPLETED experiment); optimistic-lock conflict |
| 503 | Worker unavailable for a call that needs it synchronously (module sync) |

### Pagination (list endpoints)
`?page=0&size=20&sort=createdAt,desc` → response:
```json
{ "items": [ ... ], "page": 0, "size": 20, "totalItems": 137, "totalPages": 7 }
```
Use our own envelope, not Spring's `Page` JSON (which is verbose and not a stable contract).

---

## Papers

### `GET /api/papers` → 200
```json
[{ "slug": "paged-attention", "shortName": "PagedAttention",
   "title": "Efficient Memory Management for Large Language Model Serving with PagedAttention",
   "venue": "SOSP", "year": 2023, "moduleCount": 1 }]
```

### `GET /api/papers/{slug}` → 200 | 404
```json
{ "slug": "paged-attention", "shortName": "PagedAttention", "title": "...",
  "authors": ["Woosuk Kwon", "..."], "venue": "SOSP", "year": 2023,
  "url": "https://arxiv.org/abs/2309.06180", "summary": "...", "docPath": "docs/research/paged-attention.md" }
```

### `GET /api/papers/{slug}/modules` → 200
```json
[{ "id": "…uuid…", "moduleKey": "paged_attention.block_manager", "version": "0.1.0",
   "name": "KV-cache block manager", "description": "...",
   "supportedDevices": ["cpu"], "configSchema": { "type": "object", "properties": { ... } } }]
```

## Experiments

### `POST /api/experiments` → 201 (Location header) | 400 | 404
```json
{
  "name": "Fragmentation vs block size (16)",
  "implementationId": "…uuid…",
  "config": { "block_size": 16, "num_physical_blocks": 4096 },
  "workload": { "workloadId": null, "generator": "poisson_requests", "params": { "rate_per_s": 4, "num_requests": 500 } },
  "seed": 42,
  "device": "cpu",
  "draft": false
}
```
Validation: `name` 1–200 chars; `seed` 0 ≤ seed < 2^63; `device` ∈ module's `supportedDevices`;
exactly one of `workload.workloadId` or `workload.generator`; `config` validated against the
implementation's `configSchema`. Response body = `ExperimentResponse` (below), status `QUEUED` (or `CREATED` if draft).

### `GET /api/experiments` → 200 (paginated)
Filters: `?status=RUNNING&paperSlug=paged-attention&implementationId=…`
Items are `ExperimentSummary`: `{ id, name, paperSlug, moduleKey, moduleVersion, status, createdAt, startedAt, completedAt, durationMs }`.

### `GET /api/experiments/{id}` → 200 | 404 (`ExperimentResponse`)
```json
{
  "id": "…", "name": "...", "status": "RUNNING",
  "paper": { "slug": "paged-attention", "shortName": "PagedAttention" },
  "implementation": { "id": "…", "moduleKey": "...", "version": "0.1.0" },
  "config": { ... }, "configSha256": "…", "workload": { ... }, "seed": 42, "device": "cpu",
  "gitCommit": "a1b2c3d", "gitDirty": false, "environment": { ... },
  "rerunOfId": null, "cancelRequested": false,
  "failure": null,
  "timestamps": { "createdAt": "…", "queuedAt": "…", "startedAt": "…", "completedAt": null },
  "transitions": [{ "from": null, "to": "QUEUED", "at": "…", "reason": "submitted" }]
}
```
`failure` when FAILED: `{ "reason": "MODULE_ERROR", "message": "..." }`.

### `POST /api/experiments/{id}/submit` → 200 | 409
CREATED → QUEUED.

### `POST /api/experiments/{id}/cancel` → 202 | 409
202 because cancellation of a running experiment completes asynchronously. Idempotent: cancelling twice is
still 202. 409 if already terminal.

### `POST /api/experiments/{id}/rerun` → 201 | 404
Creates a new experiment with identical implementation version, config, workload snapshot, seed and device;
`rerunOfId` = original. Optional body `{ "name": "..." }`. If the implementation version is no longer
`active`, return 409. You cannot reproduce code you no longer have.

### `GET /api/experiments/{id}/metrics` → 200
Query: `?name=kv.fragmentation.internal_ratio` (repeatable), `?summaryOnly=true`.
```json
{ "summary": [{ "name": "kv.blocks.peak_used", "value": 3012, "unit": "count", "evidenceClass": "SIMULATED", "tags": {} }],
  "series": [{ "name": "kv.utilization", "unit": "ratio", "evidenceClass": "SIMULATED", "tags": {},
               "points": [{ "step": 0, "value": 0.12 }, { "step": 1, "value": 0.19 }] }] }
```

### `GET /api/experiments/{id}/logs` → 200
Query: `?afterSeq=120&limit=500&level=WARNING` (cursor-based so the UI can tail).
```json
{ "items": [{ "seq": 121, "ts": "…", "level": "INFO", "logger": "paged_attention.block_manager", "message": "...", "fields": {} }],
  "nextAfterSeq": 121 }
```

### `GET /api/experiments/{id}/artifacts` → 200
`[{ "id": "…", "kind": "MANIFEST", "relativePath": "manifest.json", "contentType": "application/json", "sizeBytes": 2048, "sha256": "…", "createdAt": "…" }]`

### `GET /api/experiments/{id}/artifacts/{artifactId}/content` → 200 (file stream) | 404

### `GET /api/experiments/compare?ids=a,b,c` → 200 | 400 | 404
Inputs and summary metrics of 2–5 different experiments, side by side. Every `values` list follows the order of
`ids`; `null` = that run doesn't have it. Metrics with different evidence classes are never put in one row.
```json
{ "experiments": [{ "id": "…", "name": "blocks of 16", "status": "COMPLETED" }, { "id": "…", "name": "blocks of 32", "status": "COMPLETED" }],
  "inputs": [{ "key": "config.block_size", "values": [16, 32], "differs": true },
             { "key": "workload.params.rate", "values": [4, 4], "differs": false }],
  "metrics": [{ "name": "kv.blocks.peak_used", "tags": {}, "unit": "count", "evidenceClass": "SIMULATED", "values": [3012, 1604] }] }
```

## Health
`GET /actuator/health` (Spring Actuator). The frontend shows backend status from this.
