/*
 * WHAT THIS FILE IS FOR
 * A minimal, accessible tab strip (role="tablist"). The parent owns which tab is active, so the
 * choice can live in the URL (?tab=logs) and survive a reload or be shared as a link.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentDetailPage -> <Tabs tabs value onChange /> -> renders the matching tab panel itself.
 *
 * ON THE FRONTEND
 *   "Overview  Metrics  Logs  Config" under the experiment header, with an underline on the
 *   active tab and optional counts (e.g. "Logs 128").
 */
import { cn } from '@/utils/cn'

export interface TabItem<K extends string> {
  key: K
  label: string
  count?: number
}

interface TabsProps<K extends string> {
  tabs: readonly TabItem<K>[]
  value: K
  onChange: (key: K) => void
  label: string // accessible name of the tab list
}

export function Tabs<K extends string>({ tabs, value, onChange, label }: TabsProps<K>) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-4 border-b border-line">
      {tabs.map((tab) => {
        const active = tab.key === value
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={cn(
              '-mb-px flex h-9 items-center gap-1.5 border-b-2 text-[13px] font-medium transition-colors',
              active ? 'border-fg text-fg' : 'border-transparent text-fg-muted hover:text-fg',
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="rounded bg-surface-hover px-1.5 font-mono text-[11px] text-fg-muted tabular-nums">
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
