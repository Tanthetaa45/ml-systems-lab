/*
 * WHAT THIS FILE IS FOR
 * The API function for the backend's health endpoint, plus its cache key. One small file per
 * backend area (health, papers, experiments) keeps endpoint knowledge out of the pages.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   DashboardPage useQuery({ queryKey: healthKeys.backend, queryFn: fetchBackendHealth })
 *   -> getJson('/actuator/health') -> Vite proxy -> Spring Actuator.
 *   Special case handled here: when the DB is down, Actuator answers HTTP 503 WITH a normal health
 *   body {"status":"DOWN",...}. That is a valid report, not a failed request, so we return it.
 *
 * ON THE FRONTEND
 * Feeds the dashboard's "Backend: UP / DOWN" badge and the component list.
 */
import { ApiError, getJson } from '@/services/http-client'
import type { HealthResponse } from '@/types/api'

// Query keys identify cached data in TanStack Query. "as const" makes the array a fixed tuple type.
export const healthKeys = {
  backend: ['health', 'backend'] as const,
}

/**
 * Actuator answers 503 *with a normal health body* when a component (e.g. the database) is down.
 * That is a valid "DOWN" report, not a failed request, so unwrap it instead of throwing.
 */
export async function fetchBackendHealth(): Promise<HealthResponse> {
  try {
    return await getJson<HealthResponse>('/actuator/health')
  } catch (error) {
    if (error instanceof ApiError && error.status === 503 && isHealthResponse(error.body)) {
      return error.body // a DOWN report -> show "Backend: DOWN", not "unreachable"
    }
    throw error // anything else (502 from Vite, network failure) -> "unreachable"
  }
}

// Type guard: is this body shaped like a health report?
function isHealthResponse(value: unknown): value is HealthResponse {
  return typeof value === 'object' && value !== null && 'status' in value
}
