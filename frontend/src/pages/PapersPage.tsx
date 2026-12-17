/*
 * WHAT THIS FILE IS FOR
 * The paper library (/papers): every curated paper in one sortable table, with a text search and
 * a venue filter. Clicking a row opens the paper.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/papers (PaperController -> PaperService -> papers table seeded by V2__seed_papers.sql)
 *   -> filter + search in the browser (five rows; no need for server-side filtering) -> DataTable.
 *
 * ON THE FRONTEND
 *   Toolbar (search · venue), then rows: short name + title, venue, year, module count.
 */
import { useQuery } from '@tanstack/react-query'
import { RefreshCw, Search, SearchX, ServerCrash } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { Dropdown, type DropdownOption } from '@/components/common/Dropdown'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { type Column, DataTable } from '@/components/ui/DataTable'
import { inputClasses } from '@/components/ui/form'
import { Panel } from '@/components/ui/Panel'
import { papersQueryOptions } from '@/services/api/papers'
import type { PaperSummary } from '@/types/api'
import { cn } from '@/utils/cn'

const COLUMNS: Column<PaperSummary>[] = [
  {
    key: 'name',
    header: 'Paper',
    sortValue: (p) => p.shortName,
    render: (p) => (
      <div className="min-w-0">
        <Link to={`/papers/${p.slug}`} onClick={(e) => e.stopPropagation()} className="font-medium text-fg hover:underline">
          {p.shortName}
        </Link>
        <p className="truncate text-[12px] text-fg-muted">{p.title}</p>
      </div>
    ),
  },
  { key: 'venue', header: 'Venue', sortValue: (p) => p.venue, className: 'hidden sm:table-cell', render: (p) => <span className="font-mono text-[12px]">{p.venue}</span> },
  { key: 'year', header: 'Year', align: 'right', sortValue: (p) => p.year, render: (p) => p.year },
  { key: 'modules', header: 'Modules', align: 'right', sortValue: (p) => p.moduleCount, render: (p) => p.moduleCount },
]

export function PapersPage() {
  const { data, isPending, isError, refetch, isRefetching } = useQuery(papersQueryOptions())
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [venue, setVenue] = useState('all')

  // Venue choices come from the data itself ("All" + each distinct venue).
  const venueOptions = useMemo<DropdownOption<string>[]>(() => {
    const venues = [...new Set((data ?? []).map((paper) => paper.venue))].sort()
    return [{ value: 'all', label: 'All venues' }, ...venues.map((v) => ({ value: v, label: v }))]
  }, [data])

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return (data ?? []).filter(
      (paper) =>
        (venue === 'all' || paper.venue === venue) &&
        (!needle || `${paper.shortName} ${paper.title} ${paper.venue} ${paper.year}`.toLowerCase().includes(needle)),
    )
  }, [data, search, venue])

  return (
    <>
      <PageHeader
        title="Papers"
        description="Landmark ML-systems papers, each reproduced as runnable modules: CPU-first, simulated where hardware differs, always labelled."
      />

      {isError ? (
        <EmptyState icon={ServerCrash} tone="danger" title="Couldn’t load the catalog" description="The backend didn’t answer. Is it running (make backend-run)?">
          <button type="button" onClick={() => void refetch()} className={buttonClasses({ size: 'sm' })}>
            <RefreshCw className={cn('size-3.5', isRefetching && 'animate-spin')} aria-hidden /> Retry
          </button>
        </EmptyState>
      ) : (
        <Panel padded={false}>
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-muted" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, title, venue, year"
                aria-label="Search papers"
                className={cn(inputClasses, 'pl-8')}
              />
            </div>
            <Dropdown label="Venue" value={venue} options={venueOptions} onChange={setVenue} />
            {data && (
              <span className="ml-auto text-[12px] text-fg-muted tabular-nums" aria-live="polite">
                {visible.length === data.length ? `${data.length} papers` : `${visible.length} of ${data.length}`}
              </span>
            )}
          </div>
          {isPending ? (
            <p className="p-4 text-[13px] text-fg-muted">Loading…</p>
          ) : (
            <DataTable
              caption="Papers"
              columns={COLUMNS}
              rows={visible}
              rowKey={(p) => p.slug}
              onRowClick={(p) => void navigate(`/papers/${p.slug}`)}
              empty={
                <EmptyState icon={SearchX} title="No papers match" description="Try a different search or venue." className="m-4">
                  <button type="button" onClick={() => { setSearch(''); setVenue('all') }} className={buttonClasses({ size: 'sm' })}>
                    Clear filters
                  </button>
                </EmptyState>
              }
            />
          )}
        </Panel>
      )}
    </>
  )
}
