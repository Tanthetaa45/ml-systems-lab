/*
 * WHAT THIS FILE IS FOR
 * A two-column "label: value" list (a <dl>), the standard way facts about one thing are shown.
 * Values can be any React node; `mono` renders ids and hashes in the monospace font.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentOverview, PaperDetailPage -> <KeyValueList items=[...] />
 *
 * ON THE FRONTEND
 *   The "Module · Seed · Device · Config hash" fact sheet on an experiment's Overview tab.
 */
import type { ReactNode } from 'react'

import { cn } from '@/utils/cn'

export interface KeyValueItem {
  label: string
  value: ReactNode
  mono?: boolean
}

export function KeyValueList({ items, className }: { items: readonly KeyValueItem[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-6 gap-y-2 text-[13px]', className)}>
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-fg-muted">{item.label}</dt>
          <dd className={cn('min-w-0 break-words text-fg', item.mono && 'font-mono text-[12px]')}>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
