/*
 * WHAT THIS FILE IS FOR
 * The basic building block of the UI: a frosted-glass panel. With `spotlight` (default) a soft glow
 * follows the cursor across the card; with `interactive` it lifts slightly on hover.
 * The cursor position is written straight into CSS variables (--mx, --my), so moving the mouse
 * causes no React re-renders.
 *
 * ON THE FRONTEND
 *   Every card: paper cards, stat tiles, the hero, status panels.
 */
import type { HTMLAttributes, PointerEvent } from 'react'

import { cn } from '@/utils/cn'

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  spotlight?: boolean
  interactive?: boolean
}

export function GlassCard({
  spotlight = true,
  interactive = false,
  className,
  children,
  onPointerMove,
  ...rest
}: GlassCardProps) {
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`)
    event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`)
    onPointerMove?.(event)
  }

  return (
    <div
      {...rest}
      onPointerMove={spotlight ? handlePointerMove : onPointerMove}
      className={cn(
        'glass group/card relative overflow-hidden rounded-2xl',
        interactive &&
          'transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-violet-500/30 hover:shadow-2xl hover:shadow-violet-500/10',
        className,
      )}
    >
      {spotlight && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
          style={{
            background:
              'radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), var(--spotlight), transparent 45%)',
          }}
        />
      )}
      <div className="relative h-full">{children}</div>
    </div>
  )
}
