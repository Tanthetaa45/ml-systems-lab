/*
 * WHAT THIS FILE IS FOR
 * A number that eases from its previous value to the new one (about 0.6 s) instead of jumping,
 * so a refreshed count or metric draws the eye without flashing. It writes the text straight to
 * the DOM each frame (no React re-render per frame) and is static when reduced motion is on.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   StatTile / metric tiles -> <AnimatedNumber value format /> -> requestAnimationFrame loop.
 *
 * ON THE FRONTEND
 *   Dashboard counts, metric tiles and benchmark summaries counting up to their value.
 */
import { useLayoutEffect, useRef } from 'react'

import { prefersReducedMotion } from '@/utils/motion'

const DURATION_MS = 650
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3

interface AnimatedNumberProps {
  value: number
  format?: (value: number) => string
  className?: string
}

const defaultFormat = (value: number) => Math.round(value).toLocaleString()

export function AnimatedNumber({ value, format = defaultFormat, className }: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(0) // the value currently on screen; the next tween starts here

  // Layout effect: the starting value is written before the browser paints, so the final value
  // never flashes up for one frame before the count begins.
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return undefined
    const from = shown.current
    if (prefersReducedMotion() || from === value) {
      shown.current = value
      node.textContent = format(value)
      return undefined
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS)
      shown.current = from + (value - from) * easeOutCubic(t)
      node.textContent = format(t === 1 ? value : shown.current)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    node.textContent = format(from)
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, format]) // a new format function just re-renders the current value (from === value)

  // The span has no React children: the layout effect owns its text (written before paint), so
  // React never fights the per-frame updates over the same text node.
  return <span ref={ref} className={className} />
}
