/*
 * WHAT THIS FILE IS FOR
 * The message shown where data would be but isn't: nothing created yet, nothing matches a filter,
 * or a request failed. Always says what happened, gives the technical context (which filter, which
 * endpoint) and, when possible, offers the next action.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   a page's query is empty / errored -> <EmptyState icon title description context>{actions}</EmptyState>
 *
 * ON THE FRONTEND
 *   An icon tile on a faint dot-grid "canvas", a one-line title, a short explanation, a monospace
 *   context line (e.g. "status = FAILED · 0 of 12 runs") and action buttons.
 */
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/utils/cn'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: ReactNode
  context?: ReactNode // monospace technical detail: the filter, query or endpoint involved
  children?: ReactNode // action buttons
  tone?: 'default' | 'danger'
  className?: string
}

export function EmptyState({ icon: Icon, title, description, context, children, tone = 'default', className }: EmptyStateProps) {
  const danger = tone === 'danger'
  return (
    <div className={cn('relative isolate flex animate-rise flex-col items-center overflow-hidden px-6 py-12 text-center', className)}>
      {/* dot grid fading out from the centre: reads as an empty canvas, not a grey box */}
      <div
        aria-hidden
        className="dot-grid absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)]"
      />
      <div
        className={cn(
          'mb-4 flex size-11 items-center justify-center rounded-xl border bg-surface shadow-panel',
          danger ? 'border-bad/30 text-bad' : 'border-line text-accent',
        )}
      >
        <Icon className="size-5" aria-hidden />
      </div>
      <h3 className="text-[14px] font-semibold text-fg">{title}</h3>
      <div className="mt-1 max-w-md text-[13px] leading-relaxed text-fg-muted">{description}</div>
      {context !== undefined && (
        <code
          className={cn(
            'mt-3 rounded-md border px-2 py-0.5 font-mono text-[11px]',
            danger ? 'border-bad/25 bg-bad/5 text-bad' : 'border-line bg-surface-raised text-fg-muted',
          )}
        >
          {context}
        </code>
      )}
      {children !== undefined && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{children}</div>}
    </div>
  )
}
