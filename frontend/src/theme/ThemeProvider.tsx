/*
 * WHAT THIS FILE IS FOR
 * Holds the user's theme preference (light / dark / system) in React state, follows the OS when
 * set to "system", keeps <html class="dark"> in sync, and saves the choice to localStorage.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   App.tsx wraps the app in <ThemeProvider> -> any component calls useTheme() (theme.ts).
 *
 * ON THE FRONTEND
 *   Invisible itself; it is why the theme menu works and the choice survives a reload.
 */
import { type ReactNode, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'

import {
  type ThemeContextValue,
  type ThemePreference,
  ThemeContext,
  applyThemeClass,
  getSystemPrefersDark,
  readStoredPreference,
  resolveTheme,
  storePreference,
  subscribeToSystemTheme,
  withThemeTransition,
} from './theme'

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Lazy initial state: read localStorage once, on first render.
  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredPreference)
  // Live OS preference (re-renders when the user flips macOS appearance).
  const systemDark = useSyncExternalStore(subscribeToSystemTheme, getSystemPrefersDark, () => false)
  const resolved = resolveTheme(preference, systemDark)

  // Keep the DOM in sync (also covers OS changes while on "system").
  useEffect(() => {
    applyThemeClass(resolved)
  }, [resolved])

  const setPreference = useCallback<ThemeContextValue['setPreference']>(
    (next, origin) => {
      storePreference(next)
      withThemeTransition(() => {
        applyThemeClass(resolveTheme(next, getSystemPrefersDark())) // paint new theme now
        setPreferenceState(next)
      }, origin)
    },
    [],
  )

  const value = useMemo(() => ({ preference, resolved, setPreference }), [preference, resolved, setPreference])

  return <ThemeContext value={value}>{children}</ThemeContext>
}
