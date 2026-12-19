/*
 * WHAT THIS FILE IS FOR
 * Checks the app shell: the sidebar has a link for every section (pointing at the right URL), and
 * ⌘K / Ctrl+K opens the command palette, which Escape closes.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   npm test / CI -> Vitest renders AppShell with the same providers as the real app (theme, query
 *   cache, an in-memory router). fetch is stubbed to fail, as if the backend were offline.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '@/theme/ThemeProvider'

import { AppShell } from './AppShell'

function renderShell() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AppShell />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AppShell', () => {
  it('renders a link for every top-level section', () => {
    renderShell()

    // Find elements by accessible role + name (not CSS classes), which keeps tests robust.
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(nav).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: 'Papers' })).toHaveAttribute('href', '/papers')
    expect(screen.getByRole('link', { name: 'Experiments' })).toHaveAttribute('href', '/experiments')
    expect(screen.getByRole('link', { name: 'Compare' })).toHaveAttribute('href', '/compare')
  })

  it('opens the command palette with Ctrl+K and closes it with Escape', () => {
    renderShell()
    expect(screen.queryByRole('dialog', { name: 'Command palette' })).not.toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const input = screen.getByRole('combobox', { name: 'Search commands' })
    expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'compa' } })
    expect(screen.getByRole('option', { name: /Compare/ })).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Command palette' })).not.toBeInTheDocument()
  })
})
