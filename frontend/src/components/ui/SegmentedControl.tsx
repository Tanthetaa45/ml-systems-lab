/*
 * WHAT THIS FILE IS FOR
 * A compact single-choice control (radio group) whose highlighted "thumb" slides to the chosen
 * option with transform only. For switching a view, not navigating (that is Tabs).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PapersPage (Table | Cards), BenchmarkPreview (which metric) ->
 *   <SegmentedControl options value onChange label />
 *
 * ON THE FRONTEND
 *   A small pill group: "▤ Table  ▦ Cards", "KV waste  Throughput  Peak memory".
 */
import type { LucideIcon } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'

import { cn } from '@/utils/cn'

export interface SegmentOption<V extends string> {
  value: V
  label: string
  icon?: LucideIcon
}

interface SegmentedControlProps<V extends string> {
  options: readonly SegmentOption<V>[]
  value: V
  onChange: (value: V) => void
  label: string
  iconOnly?: boolean // show only icons (labels stay as accessible names)
}

export function SegmentedControl<V extends string>({ options, value, onChange, label, iconOnly = false }: SegmentedControlProps<V>) {
  const groupRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)

  // Same technique as Tabs: a 100px thumb moved and scaled with transform.
  useLayoutEffect(() => {
    const group = groupRef.current
    const thumb = thumbRef.current
    if (!group || !thumb) return undefined
    const place = () => {
      const active = group.querySelector<HTMLElement>('[aria-checked="true"]')
      if (!active) return
      thumb.style.transition = placed.current ? '' : 'none'
      thumb.style.transform = `translateX(${active.offsetLeft}px) scaleX(${active.offsetWidth / 100})`
      thumb.style.opacity = '1'
      placed.current = true
    }
    place()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    observer?.observe(group)
    return () => observer?.disconnect()
  }, [value, options])

  return (
    <div ref={groupRef} role="radiogroup" aria-label={label} className="relative inline-flex h-8 items-center rounded-md border border-line bg-surface-raised p-0.5">
      <span
        ref={thumbRef}
        aria-hidden
        className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 w-[100px] origin-left rounded-[5px] border border-line bg-surface opacity-0 shadow-panel transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
      />
      {options.map((option) => {
        const active = option.value === value
        const Icon = option.icon
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={iconOnly ? option.label : undefined}
            title={iconOnly ? option.label : undefined}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative z-10 inline-flex h-full items-center gap-1.5 rounded-[5px] px-2.5 text-[12px] font-medium transition-colors duration-150',
              active ? 'text-fg' : 'text-fg-muted hover:text-fg',
            )}
          >
            {Icon && <Icon className="size-3.5" aria-hidden />}
            {!iconOnly && option.label}
          </button>
        )
      })}
    </div>
  )
}
