/*
 * WHAT THIS FILE IS FOR
 * The navigation map in one place: sidebar links, mobile drawer links, command-palette entries and
 * the page title shown in the top bar all read from here, so they can never disagree.
 */
import { BookOpen, FlaskConical, GitCompareArrows, LayoutDashboard, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** true when the link should be active only on its exact path. */
  end: boolean
  description: string
}

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true, description: 'System status and overview' },
  { to: '/papers', label: 'Papers', icon: BookOpen, end: false, description: 'The research library' },
  { to: '/experiments', label: 'Experiments', icon: FlaskConical, end: false, description: 'Runs, results and logs' },
  { to: '/compare', label: 'Compare', icon: GitCompareArrows, end: false, description: 'Side-by-side results' },
]

/** Title for the top bar, derived from the URL. */
export function pageTitleFor(pathname: string): string {
  if (pathname === '/dashboard') return 'Dashboard'
  if (pathname === '/experiments/new') return 'New experiment'
  if (pathname.startsWith('/papers/')) return 'Paper'
  if (pathname.startsWith('/experiments/')) return 'Experiment'
  const match = NAV_ITEMS.find((item) => pathname.startsWith(item.to))
  return match?.label ?? 'Not found'
}
