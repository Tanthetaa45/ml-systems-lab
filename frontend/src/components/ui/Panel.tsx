/*
 * WHAT THIS FILE IS FOR
 * The basic container of the UI: a surface with a hairline border, soft elevation and an optional
 * titled header on a slightly raised strip. No blur or backdrop-filter, which keeps scrolling smooth.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   pages / feature components -> <Panel title="..." actions={...}>content</Panel>
 *
 * ON THE FRONTEND
 *   Every box on every page: the experiments table, the metrics panel, the status card, ...
 */
import type { HTMLAttributes, ReactNode } from 'react'

import { cn } from '@/utils/cn'

interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode // optional header row
  description?: ReactNode // muted line under the title
  actions?: ReactNode // right side of the header (buttons, filters)
  padded?: boolean // false for edge-to-edge content such as tables
}

export function Panel({ title, description, actions, padded = true, className, children, ...rest }: PanelProps) {
  const hasHeader = title !== undefined || actions !== undefined
  return (
    <section {...rest} className={cn('rounded-lg border border-line bg-surface shadow-panel', className)}>
      {hasHeader && (
        <header className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-t-lg border-b border-line bg-surface-raised px-4 py-2">
          <div className="min-w-0">
            {title !== undefined && <h2 className="text-[13px] font-semibold">{title}</h2>}
            {description !== undefined && <p className="text-[12px] text-fg-muted">{description}</p>}
          </div>
          {actions !== undefined && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn(padded && 'p-4')}>{children}</div>
    </section>
  )
}
