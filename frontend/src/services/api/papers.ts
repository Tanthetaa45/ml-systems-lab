/*
 * WHAT THIS FILE IS FOR
 * The catalog API from the frontend's side: fetch functions for the three PaperController endpoints
 * and the TanStack Query keys/options that cache them.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PapersPage / PaperDetailPage / Dashboard / ⌘K -> useQuery(...QueryOptions)
 *   -> getJson('/api/papers...') -> Vite proxy -> PaperController -> CatalogService -> Postgres
 *
 * ON THE FRONTEND
 *   The paper grid, paper pages, dashboard counts and the paper list in the command palette.
 */
import { queryOptions } from '@tanstack/react-query'

import { getJson } from '@/services/http-client'
import type { PaperDetail, PaperModule, PaperSummary } from '@/types/api'

export const paperKeys = {
  all: ['papers'] as const,
  detail: (slug: string) => ['papers', slug] as const,
  modules: (slug: string) => ['papers', slug, 'modules'] as const,
}

const CATALOG_STALE_MS = 60_000 // papers are curated content: they rarely change

export function papersQueryOptions() {
  return queryOptions({
    queryKey: paperKeys.all,
    queryFn: () => getJson<PaperSummary[]>('/api/papers'),
    staleTime: CATALOG_STALE_MS,
  })
}

export function paperQueryOptions(slug: string) {
  return queryOptions({
    queryKey: paperKeys.detail(slug),
    queryFn: () => getJson<PaperDetail>(`/api/papers/${encodeURIComponent(slug)}`),
    staleTime: CATALOG_STALE_MS,
  })
}

export function paperModulesQueryOptions(slug: string) {
  return queryOptions({
    queryKey: paperKeys.modules(slug),
    queryFn: () => getJson<PaperModule[]>(`/api/papers/${encodeURIComponent(slug)}/modules`),
    staleTime: CATALOG_STALE_MS,
  })
}
