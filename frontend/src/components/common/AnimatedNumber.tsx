/*
 * WHAT THIS FILE IS FOR
 * A number that counts up from 0 (ease-out) the first time it scrolls into view. Shows the final
 * value immediately for reduced-motion users.
 *
 * ON THE FRONTEND
 *   The statistic tiles on the dashboard (papers, modules, evidence classes).
 */
import { useEffect, useState } from 'react'

import { useInView } from '@/hooks/useInView'
import { useReducedMotion } from '@/hooks/useScrolled'

export function AnimatedNumber({ value, duration = 1100 }: { value: number; duration?: number }) {
  const [ref, inView] = useInView<HTMLSpanElement>()
  const reducedMotion = useReducedMotion()
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    if (!inView || reducedMotion) return
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - progress) ** 3 // easeOutCubic: fast start, gentle landing
      setDisplay(Math.round(value * eased))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [inView, reducedMotion, value, duration])

  return (
    <span ref={ref} className="tabular-nums">
      {reducedMotion ? value : display}
    </span>
  )
}
