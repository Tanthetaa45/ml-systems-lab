/*
 * WHAT THIS FILE IS FOR
 * A designed "nothing here (yet)" panel: icon in a glowing tile, title, explanation, optional
 * actions. Used for honest placeholders (features not built yet), empty results and errors.
 *
 * ON THE FRONTEND
 *   "Experiment API arrives next", "No modules synced yet", "No papers match your search", ...
 */
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/utils/cn'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: ReactNode
  children?: ReactNode
  tone?: 'default' | 'danger'
  className?: string
}

export function EmptyState({ icon: Icon, title, description, children, tone = 'default', className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-14 text-center', className)}>
      <div className="relative mb-5">
        <div
          aria-hidden
          className={cn(
            'absolute inset-0 rounded-2xl blur-xl',
            tone === 'danger' ? 'bg-rose-500/30' : 'bg-violet-500/30',
          )}
        />
        <div className="glass relative flex size-14 items-center justify-center rounded-2xl">
          <Icon
            className={cn('size-6', tone === 'danger' ? 'text-rose-500' : 'text-violet-500 dark:text-violet-400')}
            aria-hidden
          />
        </div>
      </div>
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <div className="mt-2 max-w-md text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{description}</div>
      {children && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>}
    </div>
  )
}
