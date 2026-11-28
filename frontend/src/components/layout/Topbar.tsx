/*
 * WHAT THIS FILE IS FOR
 * The bar across the top of the content: menu button (phones), current page title, search /
 * command-palette button with its ⌘K hint, a live backend pill, and the theme switch.
 * It is transparent at the top of the page and turns into frosted glass once you scroll.
 *
 * ON THE FRONTEND
 *   The sticky header on every page.
 */
import { Menu, Search } from 'lucide-react'
import { useLocation } from 'react-router'

import { Kbd } from '@/components/common/Kbd'
import { type DotTone, StatusDot } from '@/components/common/StatusDot'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { type BackendState, useBackendHealth } from '@/hooks/useBackendHealth'
import { useScrolled } from '@/hooks/useScrolled'
import { cn } from '@/utils/cn'
import { modifierKeyLabel } from '@/utils/platform'

import { pageTitleFor } from './nav'

const PILL: Record<BackendState, { text: string; tone: DotTone }> = {
  checking: { text: 'Connecting', tone: 'muted' },
  up: { text: 'Backend online', tone: 'ok' },
  down: { text: 'Database down', tone: 'warn' },
  unreachable: { text: 'Backend offline', tone: 'bad' },
}

interface TopbarProps {
  onOpenMenu: () => void
  onOpenPalette: () => void
}

export function Topbar({ onOpenMenu, onOpenPalette }: TopbarProps) {
  const scrolled = useScrolled()
  const { pathname } = useLocation()
  const { state } = useBackendHealth()
  const pill = PILL[state]

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter,box-shadow] duration-300',
        scrolled
          ? 'border-b border-[var(--glass-border)] bg-[var(--glass-bg-strong)] shadow-[0_8px_32px_-16px_rgb(0_0_0/0.25)] backdrop-blur-2xl backdrop-saturate-150'
          : 'border-b border-transparent',
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6 lg:px-10">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          className="glass inline-flex size-9 items-center justify-center rounded-xl lg:hidden"
        >
          <Menu className="size-4" aria-hidden />
        </button>

        <div className="min-w-0 flex-1">
          <div className="truncate text-sm">
            <span className="text-zinc-500">Lab</span>
            <span className="mx-2 text-zinc-300 dark:text-zinc-700">/</span>
            <span className="font-medium">{pageTitleFor(pathname)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Open command palette"
          className="glass group hidden h-9 w-64 items-center gap-2.5 rounded-xl px-3 text-sm text-zinc-500 transition-colors hover:border-violet-500/30 sm:flex"
        >
          <Search className="size-4 transition-colors group-hover:text-violet-500" aria-hidden />
          <span className="flex-1 text-left">Search or jump to…</span>
          <span className="flex gap-1">
            <Kbd>{modifierKeyLabel()}</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Search"
          className="glass inline-flex size-9 items-center justify-center rounded-xl sm:hidden"
        >
          <Search className="size-4" aria-hidden />
        </button>

        <div className="glass hidden h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium md:flex" role="status">
          <StatusDot tone={pill.tone} pulse={state === 'up'} />
          {pill.text}
        </div>

        <ThemeToggle />
      </div>
    </header>
  )
}
