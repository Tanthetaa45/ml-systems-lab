import { createBrowserRouter } from 'react-router'

import { AppShell } from '@/components/layout/AppShell'
import { ComparePage } from '@/pages/ComparePage'
import { DashboardPage } from '@/pages/DashboardPage'
import { ExperimentDetailPage } from '@/pages/ExperimentDetailPage'
import { ExperimentsPage } from '@/pages/ExperimentsPage'
import { NewExperimentPage } from '@/pages/NewExperimentPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { PaperDetailPage } from '@/pages/PaperDetailPage'
import { PapersPage } from '@/pages/PapersPage'

/** Route table (docs/implementation-guides/file-map.md). Every page renders inside AppShell. */
export const router = createBrowserRouter([
  {
    path: '/',
    Component: AppShell,
    children: [
      { index: true, Component: DashboardPage },
      { path: 'papers', Component: PapersPage },
      { path: 'papers/:slug', Component: PaperDetailPage },
      { path: 'experiments', Component: ExperimentsPage },
      // Static segment `new` outranks the dynamic `:id`, so /experiments/new is never an id.
      { path: 'experiments/new', Component: NewExperimentPage },
      { path: 'experiments/:id', Component: ExperimentDetailPage },
      { path: 'compare', Component: ComparePage },
      { path: '*', Component: NotFoundPage },
    ],
  },
])
