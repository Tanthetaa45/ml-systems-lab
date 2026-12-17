/*
 * WHAT THIS FILE IS FOR
 * The badge every metric carries, saying HOW the number was obtained (the Java EvidenceClass enum).
 * It is the project's measurement-honesty rule made visible: a simulated value never looks like a
 * measured one, and paper numbers are visibly "reported", not ours.
 *
 * ON THE FRONTEND
 *   Next to every metric and chart series (Milestone 4); the legend on the dashboard.
 */
import type { EvidenceClass } from '@/types/api'
import { EVIDENCE } from '@/utils/evidence'
import { cn } from '@/utils/cn'


export function EvidenceBadge({ evidence }: { evidence: EvidenceClass }) {
  const { label, icon: Icon, className } = EVIDENCE[evidence]
  return (
    <span className={cn('inline-flex h-5 items-center gap-1 rounded-md border border-line bg-surface px-1.5 text-[12px] font-medium whitespace-nowrap', className)}>
      <Icon className="size-3" aria-hidden />
      {label}
    </span>
  )
}
