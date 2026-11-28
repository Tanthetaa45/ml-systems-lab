/*
 * WHAT THIS FILE IS FOR
 * A thin gradient line at the very top of the window that fills as you scroll down the page.
 * It updates the bar's transform directly (once per animation frame) instead of through React
 * state, so scrolling never triggers re-renders.
 *
 * ON THE FRONTEND
 *   The violet -> cyan progress line above the top bar.
 */
import { useEffect, useRef } from 'react'

export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const root = document.documentElement
      const max = root.scrollHeight - root.clientHeight
      const progress = max > 0 ? root.scrollTop / max : 0
      if (barRef.current) barRef.current.style.transform = `scaleX(${progress})`
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[2px]">
      <div
        ref={barRef}
        className="h-full origin-left bg-linear-to-r from-violet-500 via-fuchsia-500 to-cyan-400 shadow-[0_0_12px_rgb(139_92_246/0.6)]"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  )
}
