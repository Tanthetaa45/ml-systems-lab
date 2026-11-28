/*
 * WHAT THIS FILE IS FOR
 * The pill that shows an experiment's status, one colour per state of the Java ExperimentStatus
 * enum. RUNNING gets a live pulsing dot.
 *
 * ON THE FRONTEND
 *   Experiments table and experiment pages (Milestone 4); the status legend on the Experiments page.
 */
import type { ExperimentStatus } from '@/types/api'
import { cn } from '@/utils/cn'

import { type DotTone, StatusDot } from './StatusDot'

const STYLES: Record<ExperimentStatus, { label: string; tone: DotTone; className: string }> = {
  CREATED: { label: 'Draft', tone: 'muted', className: 'bg-zinc-500/10 text-zinc-700 ring-zinc-500/20 dark:text-zinc-300' },
  QUEUED: { label: 'Queued', tone: 'info', className: 'bg-violet-500/10 text-violet-700 ring-violet-500/25 dark:text-violet-300' },
  RUNNING: { label: 'Running', tone: 'warn', className: 'bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300' },
  COMPLETED: { label: 'Completed', tone: 'ok', className: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300' },
  FAILED: { label: 'Failed', tone: 'bad', className: 'bg-rose-500/10 text-rose-700 ring-rose-500/25 dark:text-rose-300' },
  CANCELLED: { label: 'Cancelled', tone: 'muted', className: 'bg-zinc-500/10 text-zinc-600 ring-zinc-500/20 dark:text-zinc-400' },
}

export function StatusBadge({ status }: { status: ExperimentStatus }) {
  const style = STYLES[status]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1', style.className)}>
      <StatusDot tone={style.tone} pulse={status === 'RUNNING'} />
      {style.label}
    </span>
  )
}
