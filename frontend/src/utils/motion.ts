/*
 * WHAT THIS FILE IS FOR
 * Small helpers for motion that CSS alone cannot do: whether the user asked the OS for reduced
 * motion, and the inline style that staggers an entrance animation by list position.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   AnimatedNumber reads prefersReducedMotion(); lists pass stagger(index) to their items.
 *
 * ON THE FRONTEND
 *   Cards and panels that settle in one after another; numbers that count up (or don't, when the
 *   user prefers reduced motion).
 */
import type { CSSProperties } from 'react'

/** True when the OS asks for less motion; also false outside a browser (tests, SSR). */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/** Inline style for the `stagger` utility: item i starts i × 45 ms later (capped so long lists stay fast). */
export function stagger(index: number, cap = 12): CSSProperties {
  return { '--i': Math.min(index, cap) } as CSSProperties
}
