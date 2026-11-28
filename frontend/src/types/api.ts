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

// ---------------------------------------------------------------- experiments (next backend step)
/** Mirrors the Java enum ExperimentStatus. */
export type ExperimentStatus = 'CREATED' | 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'

/** Mirrors the Java enum EvidenceClass (docs/architecture/measurement-taxonomy.md). */
export type EvidenceClass = 'MEASURED_CPU' | 'MEASURED_MPS' | 'SIMULATED' | 'ANALYTICAL' | 'PAPER_REPORTED'
