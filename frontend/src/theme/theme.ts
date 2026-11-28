/*
 * WHAT THIS FILE IS FOR
 * Everything about light/dark mode that isn't a component: the stored preference, the OS
 * preference, applying the `dark` class to <html>, the circular "reveal" animation when switching,
 * and the useTheme() hook components call.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   index.html inline script (first paint) -> ThemeProvider (React state) -> useTheme() in
 *   ThemeToggle / CommandPalette -> setPreference() -> applyThemeClass() + localStorage.
 *
 * ON THE FRONTEND
 *   The sun/moon/monitor menu in the top bar, the theme commands in ⌘K, and the circular wipe.
 */
import { createContext, useContext } from 'react'
import { flushSync } from 'react-dom'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

/** Same key as the inline script in index.html. */
export const THEME_STORAGE_KEY = 'mlsl-theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

export function readStoredPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY)
    if (value === 'light' || value === 'dark' || value === 'system') return value
  } catch {
    // storage unavailable (private mode, tests): fall through to the default
  }
  return 'system'
}

export function storePreference(preference: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // ignore: the choice just won't survive a reload
  }
}

// --- OS preference, shaped for React's useSyncExternalStore(subscribe, getSnapshot) ---
export function subscribeToSystemTheme(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const media = window.matchMedia(DARK_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
export function getSystemPrefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === 'system') return systemDark ? 'dark' : 'light'
  return preference
}

/** Put the theme on <html>: Tailwind's dark: variant keys off the `dark` class. */
export function applyThemeClass(theme: ResolvedTheme): void {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#09090b' : '#fafafa')
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void> }
}

/**
 * Run a theme change inside a View Transition and grow the new theme as a circle from `origin`
 * (e.g. the toggle button). Falls back to an instant switch where unsupported or reduced motion.
 */
export function withThemeTransition(update: () => void, origin?: { x: number; y: number }): void {
  const doc = document as ViewTransitionDocument
  if (!doc.startViewTransition || prefersReducedMotion()) {
    update()
    return
  }
  const transition = doc.startViewTransition(() => flushSync(update))
  if (!origin) return
  const { x, y } = origin
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  void transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 600, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  })
}

export interface ThemeContextValue {
  preference: ThemePreference
  resolved: ResolvedTheme
  /** origin = screen point the circular reveal grows from (optional). */
  setPreference: (preference: ThemePreference, origin?: { x: number; y: number }) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>')
  return context
}
