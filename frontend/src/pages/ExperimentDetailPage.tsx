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
import { FileCode2, FileQuestion, LayoutDashboard, LineChart, ScrollText } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Panel } from '@/components/ui/Panel'
import { KeyValueSkeleton, PageHeaderSkeleton, Skeleton, TimelineSkeleton } from '@/components/ui/Skeleton'
import { TabPanel, Tabs } from '@/components/ui/Tabs'
import { ConfigTab } from '@/features/experiments/ConfigTab'
import { ExperimentActions } from '@/features/experiments/ExperimentActions'
import { ExperimentLifecycle } from '@/features/experiments/ExperimentLifecycle'
import { ExperimentOverview } from '@/features/experiments/ExperimentOverview'
import { LogViewer } from '@/features/experiments/LogViewer'
import { MetricsTab } from '@/features/experiments/MetricsTab'
import { experimentMetricsQueryOptions, experimentQueryOptions } from '@/services/api/experiments'
import { ApiError, describeError } from '@/services/http-client'
import { formatRelative } from '@/utils/format'

const TABS = ['overview', 'metrics', 'logs', 'config'] as const
type TabKey = (typeof TABS)[number]

export function ExperimentDetailPage() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab: TabKey = TABS.find((t) => t === params.get('tab')) ?? 'overview'
  const { data: experiment, error, isPending } = useQuery(experimentQueryOptions(id))
  const live = experiment ? ExperimentLifecycle.of(experiment.status).isLive : false
  // Shares its cache entry with MetricsTab, so the count on the tab costs no extra request.
  const metrics = useQuery({ ...experimentMetricsQueryOptions(id, live), enabled: experiment !== undefined })

  if (isPending) return <ExperimentDetailSkeleton />
  if (error) {
    const notFound = error instanceof ApiError && error.status === 404
    return (
      <EmptyState
        icon={FileQuestion}
        tone={notFound ? 'default' : 'danger'}
        title={notFound ? 'Experiment not found' : 'Could not load experiment'}
        description={notFound ? 'There is no experiment with this id. It may have been created in another database.' : describeError(error)}
        context={`GET /api/experiments/${id}`}
      >
        <Link to="/experiments" className={buttonClasses({ size: 'sm' })}>Back to experiments</Link>
      </EmptyState>
    )
  }

  const metricCount = metrics.data ? metrics.data.summary.length + metrics.data.series.length : undefined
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
        idPrefix="experiment"
        label="Experiment sections"
        value={tab}
        onChange={(next) => setParams(next === 'overview' ? {} : { tab: next }, { replace: true })}
        tabs={[
          { key: 'overview', label: 'Overview', icon: LayoutDashboard },
          { key: 'metrics', label: 'Metrics', icon: LineChart, ...(metricCount !== undefined ? { count: metricCount } : {}) },
          { key: 'logs', label: 'Logs', icon: ScrollText },
          { key: 'config', label: 'Config', icon: FileCode2, count: Object.keys(experiment.config).length },
        ]}
      />

      <TabPanel idPrefix="experiment" value={tab}>
        {tab === 'overview' && <ExperimentOverview experiment={experiment} />}
        {tab === 'metrics' && <MetricsTab experimentId={experiment.id} live={live} />}
        {tab === 'logs' && <LogViewer experimentId={experiment.id} live={live} />}
        {tab === 'config' && <ConfigTab experiment={experiment} />}
      </TabPanel>
    </>
  )
}

/** The page's shape while the experiment loads: header, tab strip, facts strip, run + timeline panels. */
function ExperimentDetailSkeleton() {
  return (
    <div role="status" aria-label="Loading experiment">
      <PageHeaderSkeleton actions={2} />
      <div className="flex h-10 items-center gap-5 border-b border-line" aria-hidden>
        {['w-20', 'w-16', 'w-12', 'w-14'].map((w) => <Skeleton key={w} className={`h-3 ${w}`} />)}
      </div>
      <div className="mt-5 grid gap-4">
        <Skeleton className="h-[62px] w-full rounded-lg" />
        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          <Panel title="Run"><KeyValueSkeleton rows={8} /></Panel>
          <Panel title="Timeline"><TimelineSkeleton rows={3} /></Panel>
        </div>
      </div>
    </div>
  )
}
