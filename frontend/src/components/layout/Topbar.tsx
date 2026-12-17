/*
 * WHAT THIS FILE IS FOR
 * The 48px bar above every page: menu button (mobile), breadcrumb "Lab / <page>", the search
 * button that opens the command palette, and the light/dark toggle. Flat: a bottom border, no blur.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   AppShell -> <Topbar onOpenNav onOpenPalette /> ; the page title comes from nav.ts pageTitleFor(url).
 *
 * ON THE FRONTEND
 *   Top of every page: "Lab / Experiments            [ Search...  ⌘K ]  ☀".
 */
import { Menu, Search } from 'lucide-react'
import { useLocation } from 'react-router'

import { Kbd } from '@/components/common/Kbd'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { modifierKeyLabel } from '@/utils/platform'

import { pageTitleFor } from './nav'

interface TopbarProps {
  onOpenMenu: () => void
  onOpenPalette: () => void
}

export function Topbar({ onOpenMenu, onOpenPalette }: TopbarProps) {
  const { pathname } = useLocation()

  return (
    // Sticky with an opaque background: content scrolls underneath without needing blur.
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <div className="flex h-12 items-center gap-3 px-4 sm:px-6 lg:px-8">
        {/* Mobile only (hidden at lg): opens the drawer. */}
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          className="flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg lg:hidden"
        >
          <Menu className="size-4" aria-hidden />
        </button>

        {/* Breadcrumb: "Lab / <page>"; the title is derived from the URL. */}
        <nav aria-label="Breadcrumb" className="min-w-0 flex-1 truncate text-[13px]">
          <span className="text-fg-muted">Lab</span>
          <span className="mx-1.5 text-line-strong">/</span>
          <span className="font-medium">{pageTitleFor(pathname)}</span>
        </nav>

        {/* Wide search button on sm+; a plain icon button below it. Both open the palette. */}
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Open command palette"
          className="hidden h-8 w-60 items-center gap-2 rounded-md border border-line bg-surface px-2.5 text-[13px] text-fg-muted transition-colors hover:border-line-strong sm:flex"
        >
          <Search className="size-3.5" aria-hidden />
          <span className="flex-1 text-left">Search or jump to…</span>
          <span className="flex gap-0.5">
            <Kbd>{modifierKeyLabel()}</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Search"
          className="flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg sm:hidden"
        >
          <Search className="size-4" aria-hidden />
        </button>

        <ThemeToggle />
      </div>
    </header>
  )
}
