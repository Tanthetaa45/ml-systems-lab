/*
 * WHAT THIS FILE IS FOR
 * One experiment (/experiments/:id): header with status and actions, then four tabs:
 *   Overview (facts + timeline) · Metrics (summary + charts) · Logs (live tail) · Config (reproducibility)
 * The active tab lives in the URL (?tab=logs) so it survives refresh and can be linked.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/experiments/{id} (polled every 3 s while QUEUED/RUNNING) -> header + Overview/Config.
 *   Metrics and Logs tabs fetch their own endpoints (TelemetryController) only when opened.
 *
 * ON THE FRONTEND
 *   "Lab / Experiment"  ->  name, status badge, module, Submit/Cancel/Rerun, tabs.
 *   404 shows a "not found" panel instead of a blank page.
 */
import { useQuery } from '@tanstack/react-query'
import { FileQuestion } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Tabs } from '@/components/ui/Tabs'
import { ConfigTab } from '@/features/experiments/ConfigTab'
import { ExperimentActions } from '@/features/experiments/ExperimentActions'
import { ExperimentLifecycle } from '@/features/experiments/ExperimentLifecycle'
import { ExperimentOverview } from '@/features/experiments/ExperimentOverview'
import { LogViewer } from '@/features/experiments/LogViewer'
import { MetricsTab } from '@/features/experiments/MetricsTab'
import { experimentQueryOptions } from '@/services/api/experiments'
import { ApiError, describeError } from '@/services/http-client'
import { formatRelative } from '@/utils/format'

const TABS = ['overview', 'metrics', 'logs', 'config'] as const
type TabKey = (typeof TABS)[number]

export function ExperimentDetailPage() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab: TabKey = TABS.find((t) => t === params.get('tab')) ?? 'overview'
  const { data: experiment, error, isPending } = useQuery(experimentQueryOptions(id))

  if (isPending) return <p className="text-[13px] text-fg-muted">Loading experiment…</p>
  if (error) {
    const notFound = error instanceof ApiError && error.status === 404
    return (
      <EmptyState
        icon={FileQuestion}
        tone={notFound ? 'default' : 'danger'}
        title={notFound ? 'Experiment not found' : 'Could not load experiment'}
        description={notFound ? `No experiment with id ${id}.` : describeError(error)}
      >
        <Link to="/experiments" className={buttonClasses({ size: 'sm' })}>Back to experiments</Link>
      </EmptyState>
    )
  }

  const live = ExperimentLifecycle.of(experiment.status).isLive
  return (
    <>
      <PageHeader
        eyebrow={
          <Link to="/experiments" className="hover:text-fg">
            Experiments
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            {experiment.name}
            <StatusBadge status={experiment.status} />
          </span>
        }
        description={
          <span className="font-mono text-[12px]">
            {experiment.implementation.moduleKey}@{experiment.implementation.version} · created {formatRelative(experiment.timestamps.createdAt)}
          </span>
        }
        actions={<ExperimentActions experiment={experiment} />}
      />

      <Tabs<TabKey>
        label="Experiment sections"
        value={tab}
        onChange={(next) => setParams(next === 'overview' ? {} : { tab: next }, { replace: true })}
        tabs={[
          { key: 'overview', label: 'Overview' },
          { key: 'metrics', label: 'Metrics' },
          { key: 'logs', label: 'Logs' },
          { key: 'config', label: 'Config' },
        ]}
      />

      <div className="mt-4">
        {tab === 'overview' && <ExperimentOverview experiment={experiment} />}
        {tab === 'metrics' && <MetricsTab experimentId={experiment.id} live={live} />}
        {tab === 'logs' && <LogViewer experimentId={experiment.id} live={live} />}
        {tab === 'config' && <ConfigTab experiment={experiment} />}
      </div>
    </>
  )
}
