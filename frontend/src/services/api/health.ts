import { ApiError, getJson } from '@/services/http-client'
import type { HealthResponse } from '@/types/api'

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
      return error.body
    }
    throw error
  }
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return typeof value === 'object' && value !== null && 'status' in value
}
