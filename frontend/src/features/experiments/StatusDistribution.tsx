/*
 * WHAT THIS FILE IS FOR
 * A single stacked bar showing how many experiments sit in each lifecycle status, with a legend of
 * counts underneath. Counts come from one tiny query per status (size=1, read totalItems), so the
 * numbers are exact across all pages without fetching every row.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   DashboardPage -> <StatusDistribution /> -> GET /api/experiments?status=X&size=1 (x6)
 *
 * ON THE FRONTEND
 *   [██████ completed ███ failed █ running ...]   Completed 12 · Failed 3 · Running 1 ...
 *   Segments grow from the left (scaleX) when the counts arrive.
 */
import { useQueries } from '@tanstack/react-query'

import type { DotTone } from '@/components/common/StatusDot'
import { Skeleton } from '@/components/ui/Skeleton'
import { experimentListQueryOptions } from '@/services/api/experiments'
import { cn } from '@/utils/cn'

import { ExperimentLifecycle } from './ExperimentLifecycle'

const FILL: Record<DotTone, string> = {
  ok: 'bg-ok',
  bad: 'bg-bad',
  warn: 'bg-warn',
  info: 'bg-info',
  muted: 'bg-fg-muted/40',
}

export function StatusDistribution() {
  const results = useQueries({
    queries: ExperimentLifecycle.ORDER.map((status) => experimentListQueryOptions({ page: 0, size: 1, status })),
  })

  if (results.some((r) => r.isPending)) {
    return (
      <div className="grid gap-3" aria-hidden>
        <Skeleton className="h-2.5 w-full rounded-full" />
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-3 w-20" />)}</div>
      </div>
    )
  }

  const counts = ExperimentLifecycle.ORDER.map((_, i) => results[i]?.data?.totalItems ?? 0)
  const total = counts.reduce((sum, c) => sum + c, 0)
  // start = share of all statuses before this one, precomputed so render stays pure
  const slices = ExperimentLifecycle.ORDER.map((status, i) => ({
    lifecycle: ExperimentLifecycle.of(status),
    count: counts[i] ?? 0,
    start: total === 0 ? 0 : counts.slice(0, i).reduce((sum, c) => sum + c, 0) / total,
  }))

  if (total === 0) {
    return <p className="text-[12px] text-fg-muted">No experiments yet. The distribution fills in as runs are created.</p>
  }

  // Each segment is full-width and offset by the share before it, so the animation is a pure
  // transform (scaleX from the left edge) rather than an animated width.
  return (
    <div className="grid gap-3">
      <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-hover" role="img" aria-label={slices.map((s) => `${s.lifecycle.label} ${s.count}`).join(', ')}>
        {slices.map(({ lifecycle, count, start }) => {
          if (count === 0) return null
          return (
            <span
              key={lifecycle.status}
              className={cn('absolute inset-y-0 left-0 w-full origin-left transition-transform duration-[400ms] ease-out', FILL[lifecycle.tone])}
              style={{ transform: `translateX(${start * 100}%) scaleX(${count / total})` }}
            />
          )
        })}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px]">
        {slices.filter((s) => s.count > 0).map(({ lifecycle, count }) => (
          <li key={lifecycle.status} className="flex items-center gap-1.5 text-fg-muted">
            <span className={cn('size-2 rounded-sm', FILL[lifecycle.tone])} aria-hidden />
            {lifecycle.label}
            <span className="metric text-fg">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
