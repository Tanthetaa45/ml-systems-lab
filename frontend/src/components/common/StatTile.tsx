/*
 * WHAT THIS FILE IS FOR
 * One headline number in a tile: icon chip, label, value that counts up, and a hint line.
 * While the value is still loading it renders the matching skeleton in the same box, so the
 * grid never shifts.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   DashboardPage (papers, modules, experiments, running) -> <StatTile icon label value hint />
 *
 * ON THE FRONTEND
 *   The row of four tiles at the top of the dashboard.
 */
import type { LucideIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'

import { StatTileSkeleton } from '@/components/ui/Skeleton'
import { cn } from '@/utils/cn'

import { AnimatedNumber } from './AnimatedNumber'

type Tone = 'accent' | 'ok' | 'info' | 'warn'

const TONE: Record<Tone, string> = {
  accent: 'bg-accent/10 text-accent',
  ok: 'bg-ok/10 text-ok',
  info: 'bg-info/10 text-info',
  warn: 'bg-warn/10 text-warn',
}

interface StatTileProps {
  icon: LucideIcon
  label: string
  value: number | undefined // undefined = still loading
  hint?: ReactNode
  tone?: Tone
  className?: string
  style?: CSSProperties
}

export function StatTile({ icon: Icon, label, value, hint, tone = 'accent', className, style }: StatTileProps) {
  if (value === undefined) return <StatTileSkeleton />
  return (
    <div className={cn('rounded-lg border border-line bg-surface p-4 shadow-panel', className)} style={style}>
      <div className="flex items-center gap-2">
        <span className={cn('flex size-7 items-center justify-center rounded-md', TONE[tone])}>
          <Icon className="size-3.5" aria-hidden />
        </span>
        <p className="text-[12px] font-medium text-fg-muted">{label}</p>
      </div>
      <p className="metric mt-3 text-[26px] leading-none font-semibold text-fg">
        <AnimatedNumber value={value} />
      </p>
      {hint !== undefined && <p className="mt-2 text-[12px] text-fg-muted">{hint}</p>}
    </div>
  )
}
