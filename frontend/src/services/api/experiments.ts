/*
 * WHAT THIS FILE IS FOR
 * The experiment + telemetry API from the frontend's side. ExperimentApi is the one class that
 * knows the URLs of ExperimentController and TelemetryController; everything else asks it.
 * Below it: React Query key factory and query options, so every page caches and refreshes the
 * same data the same way (live experiments poll; finished ones don't).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Page -> useQuery(experimentQueryOptions(id)) -> experimentApi.get(id) -> getJson('/api/...')
 *   -> Vite proxy -> Spring Boot ExperimentController -> ExperimentService -> Postgres.
 *   Mutations (create / submit / cancel / rerun) go through postJson and then invalidate the keys.
 *
 * ON THE FRONTEND
 *   The experiments table, the detail page (header, metrics, logs), the New experiment form and
 *   the Compare page all get their data here.
 */
import { keepPreviousData, queryOptions } from '@tanstack/react-query'

import { ExperimentLifecycle } from '@/features/experiments/ExperimentLifecycle'
import { getJson, postJson } from '@/services/http-client'
import type {
  CreateExperimentRequest,
  ExperimentDetail,
  ExperimentStatus,
  ExperimentSummary,
  LogLevel,
  LogPage,
  MetricsResponse,
  Page,
} from '@/types/api'

/** Filters and paging for the experiments list (all optional except page). */
export interface ExperimentListQuery {
  page: number // 0-based, as Spring expects
  size?: number
  status?: ExperimentStatus
  paperSlug?: string
  sort?: { field: 'createdAt' | 'name' | 'status' | 'startedAt'; direction: 'asc' | 'desc' }
}

/** Encapsulates the experiment endpoints: callers never build URLs themselves. */
export class ExperimentApi {
  constructor(private readonly base = '/api/experiments') {}

  list(query: ExperimentListQuery): Promise<Page<ExperimentSummary>> {
    const params = new URLSearchParams({ page: String(query.page), size: String(query.size ?? 20) })
    if (query.status) params.set('status', query.status)
    if (query.paperSlug) params.set('paperSlug', query.paperSlug)
    if (query.sort) params.set('sort', `${query.sort.field},${query.sort.direction}`)
    return getJson(`${this.base}?${params.toString()}`)
  }

  get(id: string): Promise<ExperimentDetail> {
    return getJson(this.url(id))
  }

  metrics(id: string): Promise<MetricsResponse> {
    return getJson(`${this.url(id)}/metrics`)
  }

  logs(id: string, afterSeq: number, level?: LogLevel, limit = 500): Promise<LogPage> {
    const params = new URLSearchParams({ afterSeq: String(afterSeq), limit: String(limit) })
    if (level) params.set('level', level)
    return getJson(`${this.url(id)}/logs?${params.toString()}`)
  }

  create(request: CreateExperimentRequest): Promise<ExperimentDetail> {
    return postJson(this.base, request)
  }

  submit(id: string): Promise<ExperimentDetail> {
    return postJson(`${this.url(id)}/submit`)
  }

  cancel(id: string): Promise<ExperimentDetail> {
    return postJson(`${this.url(id)}/cancel`)
  }

  rerun(id: string, name?: string): Promise<ExperimentDetail> {
    return postJson(`${this.url(id)}/rerun`, name ? { name } : undefined)
  }

  private url(id: string): string {
    return `${this.base}/${encodeURIComponent(id)}`
  }
}

export const experimentApi = new ExperimentApi()

/** Query keys: everything about experiments starts with ['experiments'], so one invalidation refreshes all of it. */
export const experimentKeys = {
  all: ['experiments'] as const,
  list: (query: ExperimentListQuery) => ['experiments', 'list', query] as const,
  detail: (id: string) => ['experiments', id] as const,
  metrics: (id: string) => ['experiments', id, 'metrics'] as const,
}

const LIVE_POLL_MS = 3_000 // QUEUED/RUNNING runs refresh every 3 s; finished ones never

export function experimentListQueryOptions(query: ExperimentListQuery) {
  return queryOptions({
    queryKey: experimentKeys.list(query),
    queryFn: () => experimentApi.list(query),
    placeholderData: keepPreviousData, // keep the old page on screen while the next one loads
    // Poll only while something on this page is still changing.
    refetchInterval: (q) =>
      q.state.data?.items.some((e) => ExperimentLifecycle.of(e.status).isLive) ? LIVE_POLL_MS : false,
  })
}

export function experimentQueryOptions(id: string) {
  return queryOptions({
    queryKey: experimentKeys.detail(id),
    queryFn: () => experimentApi.get(id),
    refetchInterval: (q) => (q.state.data && ExperimentLifecycle.of(q.state.data.status).isLive ? LIVE_POLL_MS : false),
  })
}

export function experimentMetricsQueryOptions(id: string, live: boolean) {
  return queryOptions({
    queryKey: experimentKeys.metrics(id),
    queryFn: () => experimentApi.metrics(id),
    refetchInterval: live ? LIVE_POLL_MS : false,
  })
}
