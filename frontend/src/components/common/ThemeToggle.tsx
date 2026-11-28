/*
 * WHAT THIS FILE IS FOR
 * The theme switch in the top bar: an icon button (sun or moon, depending on what's showing) that
 * opens a dropdown with Light / Dark / System. Picking one grows the new theme as a circle from the
 * button (see withThemeTransition in theme.ts).
 *
 * ON THE FRONTEND
 *   Top-right corner of every page.
 */
import { Monitor, Moon, Sun } from 'lucide-react'

import { type ThemePreference, useTheme } from '@/theme/theme'

import { Dropdown, type DropdownOption } from './Dropdown'

const OPTIONS: readonly DropdownOption<ThemePreference>[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor, hint: 'Follows your OS setting' },
]

export function ThemeToggle() {
  const { preference, resolved, setPreference } = useTheme()
  return (
    <Dropdown
      label="Theme"
      value={preference}
      options={OPTIONS}
      onChange={setPreference}
      align="end"
      iconOnly
      triggerIcon={resolved === 'dark' ? Moon : Sun}
    />
  )
}
