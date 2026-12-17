/*
 * WHAT THIS FILE IS FOR
 * A reusable, accessible single-choice dropdown menu (no UI library needed):
 *   - click or ArrowDown on the trigger opens it; the selected option gets focus
 *   - ArrowUp/ArrowDown/Home/End move, Enter/Space choose, Escape closes and returns focus
 *   - clicking outside closes it; it fades in as a bordered panel
 * onChange also receives the trigger's screen position, which the theme switch uses as the centre
 * of its circular reveal.
 *
 * ON THE FRONTEND
 *   The theme menu (sun / moon / monitor) and the Venue / Sort filters on the Papers page.
 */
import { Check, ChevronDown, type LucideIcon } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'

import { cn } from '@/utils/cn'

export interface DropdownOption<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
  hint?: string
}

interface DropdownProps<T extends string> {
  /** Accessible name, also shown before the value: "Venue: All". */
  label: string
  value: T
  options: readonly DropdownOption<T>[]
  onChange: (value: T, origin: { x: number; y: number }) => void
  align?: 'start' | 'end'
  /** Show only an icon on the trigger (e.g. the theme switch). */
  iconOnly?: boolean
  /** Icon for the trigger; defaults to the selected option's icon. */
  triggerIcon?: LucideIcon
  className?: string
}

export function Dropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  align = 'start',
  iconOnly = false,
  triggerIcon,
  className,
}: DropdownProps<T>) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const menuId = useId()

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )
  const selected = options[selectedIndex]
  const TriggerIcon = triggerIcon ?? selected?.icon

  const openMenu = () => {
    setActive(selectedIndex)
    setOpen(true)
  }
  const closeMenu = (returnFocus: boolean) => {
    setOpen(false)
    if (returnFocus) triggerRef.current?.focus()
  }

  // Move keyboard focus to the active option while open.
  useEffect(() => {
    if (open) itemRefs.current[active]?.focus()
  }, [open, active])

  // Close when the user clicks/taps anywhere outside the menu.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const choose = (option: DropdownOption<T>) => {
    const rect = triggerRef.current?.getBoundingClientRect()
    const origin = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: innerWidth / 2, y: 0 }
    closeMenu(true)
    onChange(option.value, origin)
  }

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = options.length - 1
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActive((index) => (index >= last ? 0 : index + 1))
        break
      case 'ArrowUp':
        event.preventDefault()
        setActive((index) => (index <= 0 ? last : index - 1))
        break
      case 'Home':
        event.preventDefault()
        setActive(0)
        break
      case 'End':
        event.preventDefault()
        setActive(last)
        break
      case 'Escape':
        event.preventDefault()
        closeMenu(true)
        break
      case 'Tab':
        setOpen(false)
        break
    }
  }

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={iconOnly ? `${label}: ${selected?.label ?? ''}` : undefined}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            openMenu()
          }
        }}
        className={cn(
          'inline-flex h-8 items-center gap-2 rounded-md border border-line bg-surface text-[13px] font-medium text-fg transition-colors hover:bg-surface-hover',
          iconOnly ? 'w-9 justify-center' : 'px-3',
          open && 'border-line-strong',
        )}
      >
        {TriggerIcon && <TriggerIcon className="size-4" aria-hidden />}
        {!iconOnly && (
          <>
            <span className="text-fg-muted">{label}</span>
            <span>{selected?.label}</span>
            <ChevronDown
              className={cn('size-3.5 text-fg-muted transition-transform duration-150', open && 'rotate-180')}
              aria-hidden
            />
          </>
        )}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className={cn(
            'animate-in fade-in-0 zoom-in-98 absolute z-50 mt-1 min-w-52 rounded-lg border border-line bg-surface p-1 shadow-lg duration-100',
            align === 'end' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
          )}
        >
          {options.map((option, index) => {
            const Icon = option.icon
            const checked = option.value === value
            return (
              <button
                key={option.value}
                ref={(element) => {
                  itemRefs.current[index] = element
                }}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                tabIndex={index === active ? 0 : -1}
                onClick={() => choose(option)}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm outline-none transition-colors',
                  index === active && 'bg-surface-hover',
                  checked ? 'text-fg' : 'text-fg-muted',
                )}
              >
                {Icon && <Icon className="size-4 text-fg-muted" aria-hidden />}
                <span className="flex-1">
                  {option.label}
                  {option.hint && <span className="block text-[12px] text-fg-muted">{option.hint}</span>}
                </span>
                {checked && <Check className="size-3.5 text-fg-muted" aria-hidden />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
