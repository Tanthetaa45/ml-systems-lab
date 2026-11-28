/*
 * WHAT THIS FILE IS FOR
 * A small coloured dot for live status. `pulse` adds an expanding ring ("this is live").
 *
 * ON THE FRONTEND
 *   Backend status in the sidebar, top bar and dashboard; "in progress" markers on the roadmap.
 */
import { cn } from '@/utils/cn'

export type DotTone = 'ok' | 'bad' | 'warn' | 'muted' | 'info'

const TONES: Record<DotTone, string> = {
  ok: 'bg-emerald-500',
  bad: 'bg-rose-500',
  warn: 'bg-amber-500',
  muted: 'bg-zinc-400 dark:bg-zinc-500',
  info: 'bg-violet-500',
}

export function StatusDot({ tone, pulse = false, className }: { tone: DotTone; pulse?: boolean; className?: string }) {
  return (
    <span className={cn('relative inline-flex size-2 shrink-0', className)} aria-hidden>
      {pulse && <span className={cn('animate-pulse-ring absolute inset-0 rounded-full', TONES[tone])} />}
      <span className={cn('relative inline-flex size-2 rounded-full', TONES[tone])} />
    </span>
  )
}
