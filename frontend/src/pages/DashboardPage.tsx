/*
 * WHAT THIS FILE IS FOR
 * The home page (/): an at-a-glance operations view. Four stat tiles (papers, modules, experiments,
 * running now), the most recent experiments, live system status, the milestone roadmap, and the
 * evidence-class legend that every number in the app is labelled with.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/papers           -> paper and module counts
 *   GET /api/experiments      -> total + 5 most recent (polls while any is live)
 *   GET /api/experiments?status=RUNNING&size=1 -> "running now" count (totalItems)
 *   GET /actuator/health      -> backend + database status (useBackendHealth, every 15 s)
 *
 * ON THE FRONTEND
 *   ┌ Papers ┐┌ Modules ┐┌ Experiments ┐┌ Running ┐   icon tiles, numbers count up
 *   ┌──── Recent experiments ────┐┌ System ┐          skeleton rows while loading
 *   ┌──── Status distribution ───┘└────────┘
 *   ┌──── Roadmap (progress bar) ┐┌ Evidence ┐
 *   Panels rise in with a short stagger.
 */
import { useQuery } from '@tanstack/react-query'
import { Activity, BookOpen, Boxes, FlaskConical, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { EvidenceBadge } from '@/components/common/EvidenceBadge'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { type DotTone, StatusDot } from '@/components/common/StatusDot'
import { StatTile } from '@/components/common/StatTile'
import { type Column, DataTable } from '@/components/ui/DataTable'
import { Panel } from '@/components/ui/Panel'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { StatusDistribution } from '@/features/experiments/StatusDistribution'
import { MILESTONES, type MilestoneStatus } from '@/features/roadmap/milestones'
import { type BackendState, useBackendHealth } from '@/hooks/useBackendHealth'
import { experimentListQueryOptions } from '@/services/api/experiments'
import { papersQueryOptions } from '@/services/api/papers'
import type { EvidenceClass, ExperimentSummary } from '@/types/api'
import { cn } from '@/utils/cn'
import { EVIDENCE } from '@/utils/evidence'
import { formatDuration, formatRelative } from '@/utils/format'
import { stagger } from '@/utils/motion'

const BACKEND: Record<BackendState, { text: string; tone: DotTone }> = {
  checking: { text: 'Checking', tone: 'muted' },
  up: { text: 'Operational', tone: 'ok' },
  down: { text: 'Degraded', tone: 'warn' },
  unreachable: { text: 'Unreachable', tone: 'bad' },
}

const MILESTONE_TONE: Record<MilestoneStatus, DotTone> = { done: 'ok', active: 'info', planned: 'muted' }

const EVIDENCE_ORDER: EvidenceClass[] = ['MEASURED_CPU', 'MEASURED_MPS', 'SIMULATED', 'ANALYTICAL', 'PAPER_REPORTED']

const RECENT_COLUMNS: Column<ExperimentSummary>[] = [
  { key: 'name', header: 'Name', render: (e) => <span className="font-medium">{e.name}</span> },
  { key: 'module', header: 'Module', className: 'hidden md:table-cell', render: (e) => <span className="font-mono text-[12px] text-fg-muted">{e.moduleKey}</span> },
  { key: 'status', header: 'Status', render: (e) => <StatusBadge status={e.status} /> },
  { key: 'created', header: 'Created', className: 'hidden sm:table-cell', render: (e) => <span className="text-fg-muted">{formatRelative(e.createdAt)}</span> },
  { key: 'duration', header: 'Duration', align: 'right', render: (e) => formatDuration(e.durationMs) },
]

/** Database dot: green when UP, red for any other reported status, grey when unknown. */
function dbTone(status: string | undefined): DotTone {
  if (!status) return 'muted'
  return status === 'UP' ? 'ok' : 'bad'
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { state, data: health } = useBackendHealth()
  const papers = useQuery(papersQueryOptions())
  const recent = useQuery(experimentListQueryOptions({ page: 0, size: 5 }))
  const running = useQuery(experimentListQueryOptions({ page: 0, size: 1, status: 'RUNNING' }))

  const moduleCount = papers.data?.reduce((sum, paper) => sum + paper.moduleCount, 0)
  const backend = BACKEND[state]
  const db = health?.components?.db?.status
  const doneCount = MILESTONES.filter((m) => m.status === 'done').length

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Reproduce ML-systems papers on a laptop and measure them honestly."
        actions={
          <Link to="/experiments/new" className={buttonClasses({ variant: 'primary' })}>
            <Plus className="size-3.5" aria-hidden /> New experiment
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={BookOpen} label="Papers" value={papers.data?.length} hint="in the catalog" className="stagger" style={stagger(0)} />
        <StatTile icon={Boxes} label="Modules" value={moduleCount} hint="registered by the worker" tone="info" className="stagger" style={stagger(1)} />
        <StatTile icon={FlaskConical} label="Experiments" value={recent.data?.totalItems} hint="all time" tone="ok" className="stagger" style={stagger(2)} />
        <StatTile icon={Activity} label="Running now" value={running.data?.totalItems} hint={running.data?.totalItems ? 'polling every 3 s' : 'worker idle'} tone="warn" className="stagger" style={stagger(3)} />
      </div>

      <div className="stagger mt-4 grid gap-4 lg:grid-cols-[1fr_18rem]" style={stagger(4)}>
        <div className="grid content-start gap-4">
        <Panel
          title="Recent experiments"
          padded={false}
          actions={<Link to="/experiments" className="text-[12px] text-fg-muted hover:text-fg">View all</Link>}
        >
          {recent.isPending ? (
            <TableSkeleton columns={[{ width: 'w-36' }, { width: 'w-28', className: 'hidden md:table-cell' }, { width: 'w-20' }, { width: 'w-16', className: 'hidden sm:table-cell' }, { width: 'w-12', align: 'right' }]} rows={5} label="Loading recent experiments" />
          ) : (
            <DataTable
              caption="Recent experiments"
              columns={RECENT_COLUMNS}
              rows={recent.data?.items ?? []}
              rowKey={(e) => e.id}
              onRowClick={(e) => void navigate(`/experiments/${e.id}`)}
              empty={
                <EmptyState
                  icon={FlaskConical}
                  title="No experiments yet"
                  description="Pick a paper, choose one of its modules and a device, and the run appears here with live status."
                  context="GET /api/experiments → 0 items"
                  className="m-4"
                >
                  <Link to="/experiments/new" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                    <Plus className="size-3.5" aria-hidden /> New experiment
                  </Link>
                </EmptyState>
              }
            />
          )}
        </Panel>
        <Panel title="Status distribution" description="Every experiment, by lifecycle state">
          <StatusDistribution />
        </Panel>
        </div>

        <Panel title="System">
          <ul className="grid gap-2.5 text-[13px]" role="status">
            <li className="flex items-center justify-between">
              <span className="text-fg-muted">Backend API</span>
              <span className="flex items-center gap-2"><StatusDot tone={backend.tone} />{backend.text}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-fg-muted">PostgreSQL</span>
              <span className="flex items-center gap-2">
                <StatusDot tone={dbTone(db)} />
                {db ?? '—'}
              </span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-fg-muted">Modules synced</span>
              <span className="metric">{moduleCount ?? '—'}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-fg-muted">Python worker</span>
              <span className="text-fg-muted">via catalog sync (60 s)</span>
            </li>
          </ul>
        </Panel>
      </div>

      <div className="stagger mt-4 grid gap-4 lg:grid-cols-[1fr_18rem]" style={stagger(5)}>
        <Panel title="Roadmap" description={`${doneCount} of ${MILESTONES.length} milestones done`} padded={false}>
          <div className="border-b border-line px-4 py-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-hover">
              <div className="h-full w-full origin-left rounded-full bg-ok transition-transform duration-[400ms] ease-out" style={{ transform: `scaleX(${doneCount / MILESTONES.length})` }} />
            </div>
          </div>
          <ol className="divide-y divide-line">
            {MILESTONES.map((m) => (
              <li key={m.id} className={cn('grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-3 px-4 py-2 text-[13px] transition-colors hover:bg-surface-hover', m.status === 'active' && 'bg-info/5')}>
                <span className="font-mono text-[12px] text-fg-muted">M{m.id}</span>
                <div className="min-w-0">
                  <p className={cn('font-medium', m.status === 'planned' && 'text-fg-muted')}>{m.title}</p>
                  <p className="truncate text-[12px] text-fg-muted">{m.summary}</p>
                </div>
                <span className="flex items-center gap-1.5 text-[12px] text-fg-muted capitalize">
                  <StatusDot tone={MILESTONE_TONE[m.status]} pulse={m.status === 'active'} />
                  {m.status}
                </span>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Evidence classes" description="Every number says how it was obtained">
          <ul className="grid gap-3">
            {EVIDENCE_ORDER.map((evidence) => (
              <li key={evidence} className="grid gap-1">
                <EvidenceBadge evidence={evidence} />
                <p className="text-[12px] text-fg-muted">{EVIDENCE[evidence].description}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  )
}
