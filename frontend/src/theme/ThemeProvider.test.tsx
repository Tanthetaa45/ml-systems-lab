/*
 * WHAT THIS FILE IS FOR
 * Checks the theme system end to end through the real ThemeToggle dropdown: choosing Dark puts
 * class="dark" on <html> and saves the choice; a saved choice is restored on the next start.
 */
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ThemeToggle } from '@/components/common/ThemeToggle'

import { THEME_STORAGE_KEY } from './theme'
import { ThemeProvider } from './ThemeProvider'

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  )
}

describe('theme', () => {
  it('switches to dark through the dropdown and remembers it', () => {
    renderToggle()
    expect(document.documentElement).not.toHaveClass('dark') // jsdom reports no OS dark mode

    fireEvent.click(screen.getByRole('button', { name: /Theme/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Dark' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument() // menu closed after choosing
  })

  it('restores a saved preference on start', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    renderToggle()
    expect(document.documentElement).toHaveClass('dark')
    expect(screen.getByRole('button', { name: 'Theme: Dark' })).toBeInTheDocument()
  })
})
