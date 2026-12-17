/*
 * WHAT THIS FILE IS FOR
 * The route table: which page is drawn for which URL (from docs/implementation-guides/file-map.md).
 * Every page is a CHILD of AppShell, so the sidebar is always visible.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   App.tsx: <RouterProvider router={router} /> -> on every URL change, React Router walks this
 *   table, renders AppShell, and puts the matching child page into AppShell's <Outlet/>.
 *   In production, nginx (nginx.conf) sends every unknown path to index.html so these client-side
 *   routes still work after a page refresh.
 *
 * ON THE FRONTEND
 *   /                  Dashboard (live backend health)
 *   /papers            paper library          /papers/:slug      paper detail
 *   /experiments       experiments table      /experiments/new   new-experiment form
 *   /experiments/:id   experiment detail      /compare           comparison
 *   anything else      "Page not found"
 */
import { createBrowserRouter } from 'react-router'

import { AppShell } from '@/components/layout/AppShell'
import { ComparePage } from '@/pages/ComparePage'
import { DashboardPage } from '@/pages/DashboardPage'
import { ExperimentsPage } from '@/pages/ExperimentsPage'
import { NewExperimentPage } from '@/pages/NewExperimentPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { PaperDetailPage } from '@/pages/PaperDetailPage'
import { PapersPage } from '@/pages/PapersPage'

/** Route table (docs/implementation-guides/file-map.md). Every page renders inside AppShell. */
// createBrowserRouter uses real URLs (/papers), not "#/papers" hash URLs.
export const router = createBrowserRouter([
  {
    path: '/',
    Component: AppShell, // layout route: wraps all children
    children: [
      { index: true, Component: DashboardPage }, // index = the parent's own path, "/"
      { path: 'papers', Component: PapersPage },
      { path: 'papers/:slug', Component: PaperDetailPage }, // ":slug" = URL parameter
      { path: 'experiments', Component: ExperimentsPage },
      // Static segment `new` outranks the dynamic `:id`, so /experiments/new is never an id.
      { path: 'experiments/new', Component: NewExperimentPage },
      {
        path: 'experiments/:id',
        // Lazy: this page pulls in recharts (~400 kB), so it is downloaded only when first opened.
        lazy: async () => ({ Component: (await import('@/pages/ExperimentDetailPage')).ExperimentDetailPage }),
      },
      { path: 'compare', Component: ComparePage },
      { path: '*', Component: NotFoundPage }, // catch-all for unknown URLs
    ],
  },
])
