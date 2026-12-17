/*
 * WHAT THIS FILE IS FOR
 * The experiments list (/experiments): status filter, server-side sorting and paging, and
 * row selection that opens the Compare page. Filter, sort and page live in the URL
 * (?status=RUNNING&sort=name,asc&page=2) so a view can be bookmarked and Back works.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   URL params -> experimentListQueryOptions -> GET /api/experiments?status=&page=&size=&sort=
 *   (ExperimentController.list -> ExperimentService.list -> Postgres) -> ExperimentsTable.
 *   Polls every 3 s while any visible row is QUEUED/RUNNING.
 *
 * ON THE FRONTEND
 *   Header with "New experiment", status chips with the active filter, the table, a pager, and a
 *   "Compare (n)" button once 2+ rows are ticked.
 */
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, FlaskConical, GitCompareArrows, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import type { SortState } from '@/components/ui/DataTable'
import { Panel } from '@/components/ui/Panel'
import { ExperimentLifecycle } from '@/features/experiments/ExperimentLifecycle'
import { ExperimentsTable } from '@/features/experiments/ExperimentsTable'
import { type ExperimentListQuery, experimentListQueryOptions } from '@/services/api/experiments'
import { describeError } from '@/services/http-client'
import type { ExperimentStatus } from '@/types/api'
import { cn } from '@/utils/cn'

const PAGE_SIZE = 20
const SORTABLE = new Set(['name', 'status', 'createdAt'])
const DEFAULT_SORT: SortState = { key: 'createdAt', direction: 'desc' }

/** Reads ?status, ?sort and ?page from the URL (ignoring anything invalid). */
function readParams(params: URLSearchParams) {
  const statusParam = params.get('status')
  const status = ExperimentLifecycle.ORDER.find((s) => s === statusParam)
  const [key, direction] = (params.get('sort') ?? '').split(',')
  const sort: SortState =
    key && SORTABLE.has(key) && (direction === 'asc' || direction === 'desc') ? { key, direction } : DEFAULT_SORT
  const page = Math.max(0, Number(params.get('page') ?? '1') - 1) || 0 // URL is 1-based, API 0-based
  return { status, sort, page }
}

export function ExperimentsPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { status, sort, page } = readParams(params)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())

  const query: ExperimentListQuery = {
    page,
    size: PAGE_SIZE,
    sort: { field: sort.key as NonNullable<ExperimentListQuery['sort']>['field'], direction: sort.direction },
    ...(status ? { status } : {}),
  }
  const { data, error, isPending, isPlaceholderData } = useQuery(experimentListQueryOptions(query))

  /** Change some URL params; any filter/sort change goes back to page 1. */
  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  const toggleSelected = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <>
      <PageHeader
        title="Experiments"
        description="Every run, its status, and where its numbers came from."
        actions={
          <>
            {selected.size >= 2 && (
              <button type="button" onClick={() => void navigate(`/compare?ids=${[...selected].join(',')}`)} className={buttonClasses()}>
                <GitCompareArrows className="size-3.5" aria-hidden /> Compare ({selected.size})
              </button>
            )}
            <Link to="/experiments/new" className={buttonClasses({ variant: 'primary' })}>
              <Plus className="size-3.5" aria-hidden /> New experiment
            </Link>
          </>
        }
      />

      <Panel padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
          <div role="group" aria-label="Filter by status" className="flex flex-wrap items-center gap-1">
            <StatusChip label="All" active={!status} onClick={() => update({ status: null })} />
            {ExperimentLifecycle.ORDER.map((s: ExperimentStatus) => (
              <StatusChip key={s} label={ExperimentLifecycle.of(s).label} active={status === s} onClick={() => update({ status: s })} />
            ))}
          </div>
          {data && <span className="text-[12px] text-fg-muted tabular-nums">{data.totalItems} total</span>}
        </div>
        {error && <p className="p-4 text-[13px] text-rose-600">{describeError(error)}</p>}
        {!error && isPending && <p className="p-4 text-[13px] text-fg-muted">Loading…</p>}
        {data && !error && (
          <div className={cn(isPlaceholderData && 'opacity-60 transition-opacity')}>
            <ExperimentsTable
              rows={data.items}
              sort={sort}
              onSortChange={(s) => update({ sort: `${s.key},${s.direction}` })}
              selected={selected}
              onToggleSelected={toggleSelected}
              empty={
                <EmptyState
                  icon={FlaskConical}
                  title={status ? `No ${ExperimentLifecycle.of(status).label.toLowerCase()} experiments` : 'No experiments yet'}
                  description="Create one from a paper's module to see it here."
                  className="m-4"
                >
                  <Link to="/experiments/new" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                    <Plus className="size-3.5" aria-hidden /> New experiment
                  </Link>
                </EmptyState>
              }
            />
            {data.totalPages > 1 && (
              <nav aria-label="Pagination" className="flex items-center justify-between border-t border-line px-4 py-2 text-[12px] text-fg-muted">
                <span className="tabular-nums">
                  Page {data.page + 1} of {data.totalPages}
                </span>
                <div className="flex gap-1">
                  <button type="button" disabled={data.page === 0} onClick={() => update({ page: String(data.page) })} className={buttonClasses({ variant: 'ghost', size: 'sm' })} aria-label="Previous page">
                    <ChevronLeft className="size-3.5" />
                  </button>
                  <button type="button" disabled={data.page + 1 >= data.totalPages} onClick={() => update({ page: String(data.page + 2) })} className={buttonClasses({ variant: 'ghost', size: 'sm' })} aria-label="Next page">
                    <ChevronRight className="size-3.5" />
                  </button>
                </div>
              </nav>
            )}
          </div>
        )}
      </Panel>
    </>
  )
}

function StatusChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'h-6 rounded-md px-2 text-[12px] font-normal transition-colors',
        active ? 'bg-surface-hover font-medium text-fg' : 'text-fg-muted hover:text-fg',
      )}
    >
      {label}
    </button>
  )
}
