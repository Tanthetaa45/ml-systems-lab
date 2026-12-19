/*
 * WHAT THIS FILE IS FOR
 * Loading placeholders that copy the geometry of the real component they stand in for (same
 * heights, column widths, chart axes), so nothing jumps when the data arrives. Never a plain grey
 * block: each skeleton is a miniature of its component.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   a query isPending -> page renders <TableSkeleton columns=... /> / <ChartSkeleton /> / ... ->
 *   the real component replaces it in the same box.
 *
 * ON THE FRONTEND
 *   Shimmering rows, tiles, cards and charts while the backend answers.
 */
import { cn } from '@/utils/cn'
import { stagger } from '@/utils/motion'

/** The primitive: one shimmering rounded bar. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('skeleton block rounded', className)} />
}

/** Screen-reader text for every composite skeleton (they are aria-hidden themselves). */
function Busy({ label }: { label: string }) {
  return <span className="sr-only" role="status">{label}</span>
}

/**
 * Rows shaped like a DataTable: one entry per column gives that column's bar width (Tailwind
 * class), so the skeleton lines up with the real headers. `align: 'right'` mirrors numeric columns.
 */
export function TableSkeleton({
  columns,
  rows = 5,
  label = 'Loading table',
}: {
  columns: readonly { width: string; align?: 'left' | 'right'; className?: string }[]
  rows?: number
  label?: string
}) {
  return (
    <div className="overflow-hidden">
      <Busy label={label} />
      <table className="w-full border-collapse text-[13px]" aria-hidden>
        <thead>
          <tr className="border-b border-line">
            {columns.map((c, i) => (
              <th key={i} className={cn('px-3 py-2.5', c.className)}>
                <Skeleton className={cn('h-2.5 w-12', c.align === 'right' && 'ml-auto')} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r} className="h-10 border-b border-line last:border-b-0">
              {columns.map((c, i) => (
                <td key={i} className={cn('px-3', c.className)}>
                  {/* vary widths a little per row so the block reads as text, not a grid */}
                  <Skeleton className={cn('h-3', c.width, c.align === 'right' && 'ml-auto', r % 2 === 1 && 'opacity-70')} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Same box as StatTile: icon chip, label, big number, hint. */
export function StatTileSkeleton() {
  return (
    <div className="rounded-lg border border-line bg-surface p-4 shadow-panel" aria-hidden>
      <div className="flex items-center gap-2">
        <Skeleton className="size-7 rounded-md" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="mt-3 h-7 w-16" />
      <Skeleton className="mt-2 h-2.5 w-28" />
    </div>
  )
}

/** A chart frame: y-axis ticks, gridlines and a dashed line drifting across, at the real height. */
export function ChartSkeleton({ height = 'h-40', label = 'Loading chart' }: { height?: string; label?: string }) {
  return (
    <div className={cn('relative grid grid-cols-[2.25rem_1fr] gap-2', height)}>
      <Busy label={label} />
      <div className="flex flex-col justify-between py-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-2 w-6" />
        ))}
      </div>
      <svg className="size-full overflow-visible" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden>
        {[12, 37, 62, 87].map((y) => (
          <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
        <path
          d="M0 78 C 30 74, 45 60, 75 58 S 120 40, 150 44 S 205 26, 230 30 S 275 18, 300 20"
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="2"
          strokeDasharray="6 6"
          vectorEffect="non-scaling-stroke"
          className="animate-draw"
        />
      </svg>
    </div>
  )
}

/** Same box as PaperCard: venue chip, title lines, tags, footer stats. */
export function PaperCardSkeleton({ index = 0 }: { index?: number }) {
  return (
    <div className="stagger rounded-lg border border-line bg-surface p-4 shadow-panel" style={stagger(index)} aria-hidden>
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-24 rounded-md" />
        <Skeleton className="h-3 w-10" />
      </div>
      <Skeleton className="mt-4 h-4 w-32" />
      <Skeleton className="mt-2 h-3 w-full" />
      <Skeleton className="mt-1.5 h-3 w-4/5" />
      <div className="mt-4 flex gap-1.5">
        <Skeleton className="h-5 w-16 rounded-md" />
        <Skeleton className="h-5 w-20 rounded-md" />
      </div>
      <div className="mt-4 flex justify-between border-t border-line pt-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-14" />
      </div>
    </div>
  )
}

/** Same grid as KeyValueList: muted label column, value column. */
export function KeyValueSkeleton({ rows = 6 }: { rows?: number }) {
  const widths = ['w-40', 'w-24', 'w-16', 'w-12', 'w-20', 'w-36', 'w-28', 'w-16', 'w-48']
  return (
    <div className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-6 gap-y-3" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="contents">
          <Skeleton className="h-3 w-16" />
          <Skeleton className={cn('h-3', widths[i % widths.length])} />
        </div>
      ))}
    </div>
  )
}

/** Same shape as the status timeline: dot + label + timestamp per entry. */
export function TimelineSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-4" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="grid grid-cols-[auto_1fr] gap-x-2.5">
          <Skeleton className="mt-1 size-2 rounded-full" />
          <div className="grid gap-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-2.5 w-32" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Title + description + actions, as PageHeader lays them out. */
export function PageHeaderSkeleton({ actions = 1 }: { actions?: number }) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between" aria-hidden>
      <div className="grid gap-2">
        <Skeleton className="h-2.5 w-20" />
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-3 w-72 max-w-full" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: actions }, (_, i) => (
          <Skeleton key={i} className="h-8 w-24 rounded-md" />
        ))}
      </div>
    </div>
  )
}
