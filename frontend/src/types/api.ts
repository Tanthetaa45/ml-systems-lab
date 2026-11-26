/** Mirrors of the backend's wire formats (docs/api/rest-api.md). Grows with each milestone. */

export type HealthStatus = 'UP' | 'DOWN' | 'OUT_OF_SERVICE' | 'UNKNOWN'

export interface HealthComponent {
  status: HealthStatus
}

/** `GET /actuator/health` (Spring Boot Actuator, components shown without details). */
export interface HealthResponse {
  status: HealthStatus
  components?: Record<string, HealthComponent>
}
