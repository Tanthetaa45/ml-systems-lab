/*
 * WHAT THIS FILE IS FOR
 * The paper library (/papers): live search, a Venue filter and Sort dropdown, and an animated grid
 * of paper cards. Data is real (GET /api/papers); filtering and sorting happen in the browser
 * because the catalog is small.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   useQuery(papersQueryOptions()) -> GET /api/papers -> PaperController -> CatalogService
 *   search / venue / sort (local state) -> visible cards
 */
import { useQuery } from '@tanstack/react-query'
import { ArrowDownWideNarrow, BookOpen, RefreshCw, Search, SearchX, ServerCrash, X } from 'lucide-react'
import { useMemo, useState } from 'react'

import { buttonClasses } from '@/components/common/button'
import { Dropdown, type DropdownOption } from '@/components/common/Dropdown'
import { EmptyState } from '@/components/common/EmptyState'
import { GlassCard } from '@/components/common/GlassCard'
import { PageHeader } from '@/components/common/PageHeader'
import { Reveal } from '@/components/common/Reveal'
import { PaperCard, PaperCardSkeleton } from '@/features/papers/PaperCard'
import { papersQueryOptions } from '@/services/api/papers'
import type { PaperSummary } from '@/types/api'

type SortKey = 'newest' | 'oldest' | 'name'

const SORT_OPTIONS: readonly DropdownOption<SortKey>[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name (A–Z)' },
]

function sortPapers(papers: PaperSummary[], sort: SortKey): PaperSummary[] {
  const copy = [...papers]
  if (sort === 'name') return copy.sort((a, b) => a.shortName.localeCompare(b.shortName))
  if (sort === 'oldest') return copy.sort((a, b) => a.year - b.year || a.shortName.localeCompare(b.shortName))
  return copy.sort((a, b) => b.year - a.year || a.shortName.localeCompare(b.shortName))
}

export function PapersPage() {
  const { data, isPending, isError, refetch, isRefetching } = useQuery(papersQueryOptions())
  const [search, setSearch] = useState('')
  const [venue, setVenue] = useState('all')
  const [sort, setSort] = useState<SortKey>('newest')

  // Venue choices come from the data itself ("All" + each distinct venue).
  const venueOptions = useMemo<DropdownOption<string>[]>(() => {
    const venues = [...new Set((data ?? []).map((paper) => paper.venue))].sort()
    return [{ value: 'all', label: 'All venues' }, ...venues.map((v) => ({ value: v, label: v }))]
  }, [data])

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const filtered = (data ?? []).filter(
      (paper) =>
        (venue === 'all' || paper.venue === venue) &&
        (!needle || `${paper.shortName} ${paper.title} ${paper.venue} ${paper.year}`.toLowerCase().includes(needle)),
    )
    return sortPapers(filtered, sort)
  }, [data, search, venue, sort])

  const clearFilters = () => {
    setSearch('')
    setVenue('all')
  }

  return (
    <>
      <PageHeader
        eyebrow="Research library"
        icon={BookOpen}
        title={
          <>
            The <span className="text-gradient">paper library</span>
          </>
        }
        description="Five landmark ML-systems papers, each reproduced as runnable modules on a laptop: CPU-first, simulated where hardware differs, and always labelled."
      />

      {/* Toolbar: search + filters */}
      <Reveal delay={80} className="relative z-20 mb-8">
        <GlassCard spotlight={false} className="overflow-visible p-2">
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <label className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3 size-4 text-zinc-400" aria-hidden />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, title, venue or year…"
                aria-label="Search papers"
                className="h-10 w-full rounded-xl bg-transparent pr-9 pl-9 text-sm outline-none placeholder:text-zinc-400 focus:bg-zinc-900/[0.03] dark:focus:bg-white/[0.03]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 inline-flex size-6 items-center justify-center rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              )}
            </label>
            <div className="flex gap-2">
              <Dropdown label="Venue" value={venue} options={venueOptions} onChange={(value) => setVenue(value)} align="end" />
              <Dropdown
                label="Sort"
                value={sort}
                options={SORT_OPTIONS}
                onChange={(value) => setSort(value)}
                align="end"
                triggerIcon={ArrowDownWideNarrow}
              />
            </div>
          </div>
        </GlassCard>
      </Reveal>

      {data && (
        <p className="mb-4 text-sm text-zinc-500" aria-live="polite">
          {visible.length === data.length ? `${data.length} papers` : `${visible.length} of ${data.length} papers`}
        </p>
      )}

      {isPending && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <PaperCardSkeleton key={index} />
          ))}
        </div>
      )}

      {isError && (
        <GlassCard spotlight={false}>
          <EmptyState
            icon={ServerCrash}
            tone="danger"
            title="Couldn’t load the catalog"
            description={
              <>
                The backend didn’t answer. Make sure it’s running (<code className="font-mono">make backend-run</code>), then retry.
              </>
            }
          >
            <button type="button" onClick={() => void refetch()} className={buttonClasses({ variant: 'primary' })}>
              <RefreshCw className={isRefetching ? 'size-4 animate-spin' : 'size-4'} aria-hidden />
              Retry
            </button>
          </EmptyState>
        </GlassCard>
      )}

      {data && visible.length === 0 && (
        <GlassCard spotlight={false}>
          <EmptyState icon={SearchX} title="No papers match" description="Try a different search or clear the venue filter.">
            <button type="button" onClick={clearFilters} className={buttonClasses({ variant: 'secondary' })}>
              Clear filters
            </button>
          </EmptyState>
        </GlassCard>
      )}

      {visible.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((paper, index) => (
            <Reveal key={paper.slug} delay={index * 70} className="h-full">
              <PaperCard paper={paper} />
            </Reveal>
          ))}
        </div>
      )}
    </>
  )
}
