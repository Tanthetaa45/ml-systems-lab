/*
 * WHAT THIS FILE IS FOR
 * Shows a MetricDelta: arrow + signed percentage, coloured by its verdict (improvement green,
 * regression rose, unchanged / neutral grey). The arrow follows the number (down = smaller),
 * the colour says whether that was good for this metric.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   MetricDelta.between(...) -> <DeltaBadge delta /> in ComparePage and the Benchmarks preview.
 *
 * ON THE FRONTEND
 *   "▼ 26.2%" in green next to a faster latency; "▲ 8.0%" in rose next to a slower one.
 */
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'

import type { DeltaVerdict, MetricDelta } from '@/features/metrics/MetricDelta'
import { cn } from '@/utils/cn'

const TONE: Record<DeltaVerdict, string> = {
  improvement: 'border-ok/25 bg-ok/8 text-ok',
  regression: 'border-bad/25 bg-bad/8 text-bad',
  unchanged: 'border-line bg-surface-raised text-fg-muted',
  neutral: 'border-line bg-surface-raised text-fg-muted',
}

const VERDICT_TEXT: Record<DeltaVerdict, string> = {
  improvement: 'better',
  regression: 'worse',
  unchanged: 'unchanged',
  neutral: 'no verdict for this metric',
}

export function DeltaBadge({ delta, showSpeedup = false, className }: { delta: MetricDelta; showSpeedup?: boolean; className?: string }) {
  const rel = delta.relative
  let Icon = Minus
  if (rel !== null && delta.verdict !== 'unchanged') Icon = rel < 0 ? ArrowDownRight : ArrowUpRight
  const speedup = showSpeedup ? delta.speedup : null
  return (
    <span
      className={cn('metric inline-flex h-5 items-center gap-0.5 rounded-md border px-1.5 text-[11px] font-medium whitespace-nowrap', TONE[delta.verdict], className)}
      title={VERDICT_TEXT[delta.verdict]}
    >
      <Icon className="size-3" aria-hidden />
      {delta.formatRelative()}
      {speedup !== null && delta.verdict === 'improvement' && <span className="ml-1 opacity-80">· {speedup.toFixed(2)}×</span>}
      <span className="sr-only"> ({VERDICT_TEXT[delta.verdict]})</span>
    </span>
  )
}
