/*
 * WHAT THIS FILE IS FOR
 * The label every piece of SAMPLE data must carry. Where a view is designed but no run has
 * produced real numbers yet, it shows deterministic illustrative values, and these components
 * make that impossible to miss: amber diagonal hatching, a dashed border and the words
 * "Sample · not measured". Sample data is never an evidence class and never mixed with real metrics.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   BenchmarkPreview (paper page) -> <SampleNotice /> at the top, <SampleBadge /> on each chart.
 *
 * ON THE FRONTEND
 *   A hatched banner explaining what the numbers are and what will replace them, and a small
 *   hatched "Sample" chip on every chart and tile that shows them.
 */
import { FlaskConical } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/utils/cn'

export function SampleBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'sample-hatch inline-flex h-5 items-center gap-1 rounded-md border border-dashed border-warn/50 px-1.5 font-mono text-[10px] font-semibold tracking-wide whitespace-nowrap text-warn uppercase',
        className,
      )}
      title="Illustrative sample data, generated in the browser. Not measured."
    >
      Sample
    </span>
  )
}

export function SampleNotice({ children }: { children: ReactNode }) {
  return (
    <div role="note" className="sample-hatch flex gap-3 rounded-lg border border-dashed border-warn/45 px-4 py-3 text-[13px]">
      <FlaskConical className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
      <div className="grid gap-0.5">
        <p className="font-medium text-fg">
          Sample data <span className="font-normal text-fg-muted">· illustrative, not measured</span>
        </p>
        <div className="text-[12px] leading-relaxed text-fg-muted">{children}</div>
      </div>
    </div>
  )
}
