/*
 * WHAT THIS FILE IS FOR
 * The pill that shows an experiment's status, one colour per state of the Java ExperimentStatus
 * enum. RUNNING gets a live pulsing dot.
 *
 * ON THE FRONTEND
 *   Experiments table and experiment pages (Milestone 4); the status legend on the Experiments page.
 */
import { ExperimentLifecycle } from '@/features/experiments/ExperimentLifecycle'
import type { ExperimentStatus } from '@/types/api'

import { StatusDot } from './StatusDot'

/** Compact bordered pill: coloured dot + label. Label and colour come from ExperimentLifecycle. */
export function StatusBadge({ status }: { status: ExperimentStatus }) {
  const lifecycle = ExperimentLifecycle.of(status)
  return (
    <span className="inline-flex h-5 items-center gap-1.5 rounded-md border border-line bg-surface px-1.5 text-[12px] font-medium whitespace-nowrap text-fg">
      <StatusDot tone={lifecycle.tone} pulse={status === 'RUNNING'} />
      {lifecycle.label}
    </span>
  )
}
