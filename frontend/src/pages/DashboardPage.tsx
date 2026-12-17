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
 *   ┌ Papers ┐┌ Modules ┐┌ Experiments ┐┌ Running ┐
 *   ┌──── Recent experiments ────┐┌ System ┐
 *   ┌──── Roadmap ───────────────┐┌ Evidence ┐
 */
import { useQuery } from '@tanstack/react-query'
import { FlaskConical, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { EvidenceBadge } from '@/components/common/EvidenceBadge'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { type DotTone, StatusDot } from '@/components/common/StatusDot'
import { type Column, DataTable } from '@/components/ui/DataTable'
import { Panel } from '@/components/ui/Panel'
import { MILESTONES, type MilestoneStatus } from '@/features/roadmap/milestones'
import { type BackendState, useBackendHealth } from '@/hooks/useBackendHealth'
import { experimentListQueryOptions } from '@/services/api/experiments'
import { papersQueryOptions } from '@/services/api/papers'
import type { EvidenceClass, ExperimentSummary } from '@/types/api'
import { cn } from '@/utils/cn'
import { EVIDENCE } from '@/utils/evidence'
import { formatDuration, formatRelative } from '@/utils/format'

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

function Stat({ label, value, hint }: { label: string; value: number | undefined; hint?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3">
      <p className="text-[12px] text-fg-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value ?? '—'}</p>
      {hint && <p className="text-[12px] text-fg-muted">{hint}</p>}
    </div>
  )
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
        <Stat label="Papers" value={papers.data?.length} />
        <Stat label="Modules" value={moduleCount} hint="registered by the worker" />
        <Stat label="Experiments" value={recent.data?.totalItems} />
        <Stat label="Running now" value={running.data?.totalItems} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_18rem]">
        <Panel
          title="Recent experiments"
          padded={false}
          actions={<Link to="/experiments" className="text-[12px] text-fg-muted hover:text-fg">View all</Link>}
        >
          {recent.isPending ? (
            <p className="p-4 text-[13px] text-fg-muted">Loading…</p>
          ) : (
            <DataTable
              caption="Recent experiments"
              columns={RECENT_COLUMNS}
              rows={recent.data?.items ?? []}
              rowKey={(e) => e.id}
              onRowClick={(e) => void navigate(`/experiments/${e.id}`)}
              empty={<EmptyState icon={FlaskConical} title="No experiments yet" description="Pick a paper module and run it." className="m-4" />}
            />
          )}
        </Panel>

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
              <span className="text-fg-muted">Python worker</span>
              <span className="text-fg-muted">via backend (M2b)</span>
            </li>
          </ul>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_18rem]">
        <Panel title="Roadmap" padded={false}>
          <ol className="divide-y divide-line">
            {MILESTONES.map((m) => (
              <li key={m.id} className="grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-3 px-4 py-2 text-[13px]">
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
