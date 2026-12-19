/*
 * WHAT THIS FILE IS FOR
 * The catch-all page for unknown URLs (router.tsx path '*'): a plain 404 with a way back.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Any URL no route matches -> AppShell renders this inside <Outlet/> (the sidebar stays).
 *
 * ON THE FRONTEND
 *   "404 · Page not found" panel with a "Back to dashboard" button.
 */
import { Compass } from 'lucide-react'
import { Link } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'

export function NotFoundPage() {
  return (
    <EmptyState icon={Compass} title="Page not found" description="Nothing lives at this address. Try ⌘K, or head back to the dashboard." className="mt-10">
      <Link to="/dashboard" className={buttonClasses({ size: 'sm' })}>
        Back to dashboard
      </Link>
    </EmptyState>
  )
}
