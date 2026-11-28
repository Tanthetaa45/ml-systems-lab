/*
 * WHAT THIS FILE IS FOR
 * One hook for "is the backend alive?", shared by the sidebar status card, the top-bar pill and the
 * dashboard. All three use the same query key, so TanStack Query makes ONE request every 5 s and
 * shares the answer.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   useBackendHealth() -> fetchBackendHealth() -> GET /actuator/health (Vite proxy -> Spring Boot)
 *     200 UP -> 'up'   |   503 DOWN (DB unreachable) -> 'down'   |   no answer / 502 -> 'unreachable'
 *
 * ON THE FRONTEND
 *   Green / red status dots and labels across the app.
 */
import { useQuery } from '@tanstack/react-query'

import { fetchBackendHealth, healthKeys } from '@/services/api/health'
import type { HealthResponse } from '@/types/api'

export type BackendState = 'checking' | 'up' | 'down' | 'unreachable'

const POLL_INTERVAL_MS = 5_000

function toState(isPending: boolean, data: HealthResponse | undefined): BackendState {
  if (data) return data.status === 'UP' ? 'up' : 'down'
  if (isPending) return 'checking'
  return 'unreachable'
}

export function useBackendHealth() {
  const query = useQuery({
    queryKey: healthKeys.backend,
    queryFn: fetchBackendHealth,
    refetchInterval: POLL_INTERVAL_MS,
    retry: false, // a failed poll shows "unreachable" now; the next poll is the retry
  })
  // On error TanStack keeps the last good data; drop it so a dead backend isn't shown as UP.
  const data = query.isError ? undefined : query.data
  return { state: toState(query.isPending, data), data, refetch: query.refetch }
}
