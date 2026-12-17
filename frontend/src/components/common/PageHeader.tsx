/*
 * WHAT THIS FILE IS FOR
 * The title block at the top of every page: an optional small context line, the page title, one
 * line of description, and the page's main actions on the right.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   every page renders <PageHeader ... /> first, inside AppShell's <main>.
 *
 * ON THE FRONTEND
 *   e.g. "Experiments · 12 runs" with a "New experiment" button on the right.
 */
import type { ReactNode } from 'react'

interface PageHeaderProps {
  eyebrow?: ReactNode // small muted line above the title (section name, id, ...)
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow !== undefined && <div className="mb-1 text-[12px] text-fg-muted">{eyebrow}</div>}
        <h1 className="truncate text-xl font-semibold tracking-tight">{title}</h1>
        {description !== undefined && <p className="mt-1 max-w-3xl text-[13px] text-fg-muted">{description}</p>}
      </div>
      {actions !== undefined && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
