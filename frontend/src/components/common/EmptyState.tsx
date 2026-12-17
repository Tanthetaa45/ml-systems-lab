/*
 * WHAT THIS FILE IS FOR
 * The message shown where data would be but isn't: nothing created yet, nothing matches a filter,
 * or a request failed. Always says what happened and, when possible, offers the next action.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   a page's query is empty / errored -> <EmptyState icon title description>{actions}</EmptyState>
 *
 * ON THE FRONTEND
 *   A centred icon, a one-line title, a short explanation and buttons, inside a panel.
 */
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/utils/cn'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: ReactNode
  children?: ReactNode // action buttons
  tone?: 'default' | 'danger'
  className?: string
}

export function EmptyState({ icon: Icon, title, description, children, tone = 'default', className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      <div
        className={cn(
          'mb-4 flex size-10 items-center justify-center rounded-lg border',
          tone === 'danger' ? 'border-rose-500/30 text-rose-500' : 'border-line text-fg-muted',
        )}
      >
        <Icon className="size-5" aria-hidden />
      </div>
      <h3 className="text-[14px] font-semibold">{title}</h3>
      <div className="mt-1 max-w-md text-[13px] leading-relaxed text-fg-muted">{description}</div>
      {children !== undefined && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{children}</div>}
    </div>
  )
}
