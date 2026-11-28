/*
 * WHAT THIS FILE IS FOR
 * useInView(): tells a component when its element scrolls into the viewport, using the browser's
 * IntersectionObserver (cheap: no scroll listeners). Returns [ref, inView]; attach `ref` to the
 * element. With `once` (default) it stays true after the first appearance.
 *
 * ON THE FRONTEND
 *   Powers the fade-up "reveal" of sections and the count-up statistics on the dashboard.
 */
import { useEffect, useState } from 'react'

interface InViewOptions {
  once?: boolean
  rootMargin?: string
}

export function useInView<T extends Element>({
  once = true,
  rootMargin = '0px 0px -8% 0px',
}: InViewOptions = {}) {
  // A callback ref stored in state, so the effect re-runs when the element mounts.
  const [node, setNode] = useState<T | null>(null)
  // Where IntersectionObserver doesn't exist (old browsers, tests), just treat things as visible.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        if (entry.isIntersecting) {
          setInView(true)
          if (once) observer.disconnect()
        } else if (!once) {
          setInView(false)
        }
      },
      { rootMargin, threshold: 0.08 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [node, once, rootMargin])

  return [setNode, inView] as const
}
