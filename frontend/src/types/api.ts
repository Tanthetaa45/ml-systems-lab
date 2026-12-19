/*
 * WHAT THIS FILE IS FOR
 * TypeScript types that mirror the backend's JSON (docs/api/rest-api.md). They let the compiler
 * catch typos and power autocomplete. They describe shapes only: no runtime code.
 * The Java DTO records (PaperSummaryResponse, ...) are the backend side of the same contract.
 *
 * ON THE FRONTEND
 *   Not visible itself; it types the data behind every page.
 */

// ---------------------------------------------------------------- health (Spring Actuator)
export type HealthStatus = 'UP' | 'DOWN' | 'OUT_OF_SERVICE' | 'UNKNOWN'

export interface HealthComponent {
  status: HealthStatus
}

/** `GET /actuator/health` (components shown without details). */
export interface HealthResponse {
  status: HealthStatus
  components?: Record<string, HealthComponent>
}

// ---------------------------------------------------------------- catalog (PaperController)
/** One element of `GET /api/papers` (Java: PaperSummaryResponse). */
export interface PaperSummary {
  slug: string
  shortName: string
  title: string
  venue: string
  year: number
  moduleCount: number
}

/** `GET /api/papers/{slug}` (Java: PaperDetailResponse). */
export interface PaperDetail {
  slug: string
  shortName: string
  title: string
  authors: string[]
  venue: string
  year: number
  url: string | null
  summary: string
  docPath: string | null
}

/** One element of `GET /api/papers/{slug}/modules` (Java: ImplementationResponse). */
export interface PaperModule {
  id: string
  moduleKey: string
  version: string
  name: string
  description: string | null
  supportedDevices: string[]
  configSchema: Record<string, unknown>
}

// ---------------------------------------------------------------- experiments (ExperimentController)
export type ExperimentStatus = 'CREATED' | 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'

export type FailureReason =
  | 'MODULE_ERROR'
  | 'INVALID_CONFIG'
  | 'WORKER_UNAVAILABLE'
  | 'DISPATCH_REJECTED'
  | 'DISPATCH_TIMEOUT'
  | 'HEARTBEAT_TIMEOUT'
  | 'CHILD_CRASHED'
  | 'OUT_OF_MEMORY'
  | 'INTERNAL_ERROR'

export type EvidenceClass = 'MEASURED_CPU' | 'MEASURED_MPS' | 'SIMULATED' | 'ANALYTICAL' | 'PAPER_REPORTED'

export type JsonObject = Record<string, unknown>

/** Spring's page wrapper (PageResponse.java): one page of items plus totals. `page` is 0-based. */
export interface Page<T> {
  items: T[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

/** One row of `GET /api/experiments` (ExperimentSummaryResponse). Instants are ISO-8601 strings. */
export interface ExperimentSummary {
  id: string
  name: string
  paperSlug: string | null // null for diagnostics modules
  moduleKey: string
  moduleVersion: string
  status: ExperimentStatus
  createdAt: string
  startedAt: string | null
  completedAt: string | null
  durationMs: number | null // time so far while RUNNING, null before start
}

export interface StatusTransition {
  from: ExperimentStatus | null // null for the very first transition (creation)
  to: ExperimentStatus
  at: string
  reason: string | null
}

/** `GET /api/experiments/{id}` (ExperimentResponse): everything needed to understand and reproduce a run. */
export interface ExperimentDetail {
  id: string
  name: string
  status: ExperimentStatus
  paper: { slug: string; shortName: string } | null
  implementation: { id: string; moduleKey: string; version: string }
  config: JsonObject
  configSha256: string
  workload: JsonObject
  seed: number
  device: string
  gitCommit: string | null
  gitDirty: boolean | null
  environment: JsonObject | null
  rerunOfId: string | null
  cancelRequested: boolean
  failure: { reason: FailureReason; message: string } | null
  timestamps: { createdAt: string; queuedAt: string | null; startedAt: string | null; completedAt: string | null }
  transitions: StatusTransition[]
}

/** Body of `POST /api/experiments` (CreateExperimentRequest). */
export interface CreateExperimentRequest {
  name: string
  implementationId: string
  config: JsonObject
  workload: { workloadId?: string; generator?: string; params?: JsonObject }
  seed: number
  device: string
  draft: boolean // true = stay CREATED (draft); false = go straight to QUEUED
}

// ---------------------------------------------------------------- telemetry (TelemetryController)
export interface MetricSummary {
  name: string
  value: number
  unit: string
  evidenceClass: EvidenceClass
  tags: JsonObject
}

export interface MetricSeries {
  name: string
  unit: string
  evidenceClass: EvidenceClass
  tags: JsonObject
  points: { step: number; value: number }[]
}

/** `GET /api/experiments/{id}/metrics` */
export interface MetricsResponse {
  summary: MetricSummary[]
  series: MetricSeries[]
}

export type LogLevel = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR'

export interface LogEntry {
  seq: number // per-experiment sequence number, strictly increasing
  ts: string
  level: LogLevel
  logger: string | null
  message: string
  fields: JsonObject | null
}

/** `GET /api/experiments/{id}/logs?afterSeq=` : the next page plus the cursor for the one after. */
export interface LogPage {
  items: LogEntry[]
  nextAfterSeq: number
}
