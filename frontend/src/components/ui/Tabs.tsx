/*
 * WHAT THIS FILE IS FOR
 * An accessible tab strip (WAI-ARIA tabs pattern) with icon + label + optional count, and an
 * underline that slides to the active tab. The parent owns which tab is active, so the choice can
 * live in the URL (?tab=logs) and survive a reload or be shared as a link. TabPanel is the matching
 * region; it fades its content in whenever the tab changes.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentDetailPage / PaperDetailPage -> <Tabs idPrefix tabs value onChange /> +
 *   <TabPanel idPrefix value>…</TabPanel>.
 *
 * ON THE FRONTEND
 *   "Overview · Metrics 12 · Logs · Config" under a page header. Arrow keys / Home / End move
 *   between tabs; the underline glides (transform only) instead of jumping.
 */
import type { LucideIcon } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef } from 'react'

import { cn } from '@/utils/cn'

export interface TabItem<K extends string> {
  key: K
  label: string
  icon?: LucideIcon
  count?: number
}

interface TabsProps<K extends string> {
  tabs: readonly TabItem<K>[]
  value: K
  onChange: (key: K) => void
  label: string // accessible name of the tab list
  idPrefix: string // ties each tab to its panel (aria-controls / aria-labelledby)
}

const tabId = (prefix: string, key: string) => `${prefix}-tab-${key}`
const panelId = (prefix: string, key: string) => `${prefix}-panel-${key}`

export function Tabs<K extends string>({ tabs, value, onChange, label, idPrefix }: TabsProps<K>) {
  const listRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const placed = useRef(false) // first placement is instant; later moves animate

  // Measure the active tab and move the underline there. The bar is 100px wide and scaled with
  // transform, so the movement stays on the compositor (no width/left animation).
  useLayoutEffect(() => {
    const list = listRef.current
    const bar = indicatorRef.current
    if (!list || !bar) return undefined
    const place = () => {
      const active = list.querySelector<HTMLElement>('[aria-selected="true"]')
      if (!active) return
      bar.style.transition = placed.current ? '' : 'none'
      bar.style.transform = `translateX(${active.offsetLeft}px) scaleX(${active.offsetWidth / 100})`
      bar.style.opacity = '1'
      placed.current = true
    }
    place()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    observer?.observe(list)
    return () => observer?.disconnect()
  }, [value, tabs])

  // Roving focus: arrows move between tabs and select them (automatic activation).
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((t) => t.key === value)
    const last = tabs.length - 1
    const target = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[
      event.key
    ]
    const next = target === undefined ? undefined : tabs[target]
    if (!next) return
    event.preventDefault()
    onChange(next.key)
    listRef.current?.querySelector<HTMLElement>(`#${CSS.escape(tabId(idPrefix, next.key))}`)?.focus()
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="relative flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]"
    >
      {tabs.map((tab) => {
        const active = tab.key === value
        const Icon = tab.icon
        return (
          <button
            key={tab.key}
            id={tabId(idPrefix, tab.key)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelId(idPrefix, tab.key)}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.key)}
            className={cn(
              'group flex h-10 shrink-0 items-center gap-1.5 rounded-t-md px-2.5 text-[13px] font-medium transition-colors duration-150',
              active ? 'text-fg' : 'text-fg-muted hover:bg-surface-hover/60 hover:text-fg',
            )}
          >
            {Icon && (
              <Icon
                className={cn('size-3.5 transition-colors', active ? 'text-accent' : 'text-fg-muted group-hover:text-fg')}
                aria-hidden
              />
            )}
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cn(
                  'metric min-w-5 rounded-full px-1.5 text-center text-[11px] leading-[18px] transition-colors',
                  active ? 'bg-accent/12 text-accent' : 'bg-surface-hover text-fg-muted',
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
      <span
        ref={indicatorRef}
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-0 h-0.5 w-[100px] origin-left rounded-full bg-accent opacity-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
      />
    </div>
  )
}

/** The region a tab controls. Keyed by `value`, so its content fades in on every switch. */
export function TabPanel({ idPrefix, value, children, className }: { idPrefix: string; value: string; children: ReactNode; className?: string }) {
  return (
    <div
      key={value}
      id={panelId(idPrefix, value)}
      role="tabpanel"
      aria-labelledby={tabId(idPrefix, value)}
      tabIndex={0}
      className={cn('mt-5 animate-rise outline-none', className)}
    >
      {children}
    </div>
  )
}
