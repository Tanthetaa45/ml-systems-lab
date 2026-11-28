/*
 * WHAT THIS FILE IS FOR
 * useScrolled(): true once the page has scrolled past `threshold` px. useReducedMotion(): true when
 * the OS asks for less motion. Both subscribe to the browser with useSyncExternalStore, React's
 * built-in way to read live browser state without effects.
 *
 * ON THE FRONTEND
 *   The top bar turns into frosted glass after you scroll; animations are skipped for reduced motion.
 */
import { useSyncExternalStore } from 'react'

function subscribeToScroll(onChange: () => void): () => void {
  window.addEventListener('scroll', onChange, { passive: true })
  return () => window.removeEventListener('scroll', onChange)
}

export function useScrolled(threshold = 8): boolean {
  return useSyncExternalStore(
    subscribeToScroll,
    () => window.scrollY > threshold,
    () => false,
  )
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

function subscribeToReducedMotion(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const media = window.matchMedia(REDUCED_MOTION)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    () => typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  )
}
