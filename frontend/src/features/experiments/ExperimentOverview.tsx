/*
 * WHAT THIS FILE IS FOR
 * The Overview tab of an experiment: a strip of headline run facts (hardware, seed, duration,
 * module version), why it failed (if it did), the full fact sheet (module, paper, config hash, git
 * commit, rerun link) and the status timeline from the transition history the backend records on
 * every state change.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentDetailPage -> GET /api/experiments/{id} -> <ExperimentOverview experiment />
 *
 * ON THE FRONTEND
 *   Top: four fact cells. A red panel when status is FAILED. Left: the fact sheet. Right:
 *   "Created -> Queued -> Running -> Completed" as a connected vertical timeline with durations
 *   between steps.
 */
import { AlertTriangle, Clock3, Cpu, Hash, Package } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { DeviceBadge } from '@/components/common/DeviceBadge'
import { StatusDot } from '@/components/common/StatusDot'
import { KeyValueList } from '@/components/ui/KeyValueList'
import { Panel } from '@/components/ui/Panel'
import type { ExperimentDetail } from '@/types/api'
import { cn } from '@/utils/cn'
import { formatDateTime, formatDuration, shortId } from '@/utils/format'
import { stagger } from '@/utils/motion'

import { ExperimentLifecycle, FAILURE_REASON_LABEL } from './ExperimentLifecycle'

/** Wall-clock run time: start -> completion, or start -> now while running. */
function runDuration(experiment: ExperimentDetail): number | null {
  const { startedAt, completedAt } = experiment.timestamps
  if (!startedAt) return null
  const end = completedAt ? new Date(completedAt) : new Date()
  return end.getTime() - new Date(startedAt).getTime()
}

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-fg-muted uppercase">
        <Icon className="size-3" aria-hidden />
        {label}
      </p>
      <div className="mt-1.5 flex h-5 items-center truncate text-[13px] font-medium">{children}</div>
    </div>
  )
}

export function ExperimentOverview({ experiment }: { experiment: ExperimentDetail }) {
  const { implementation, paper, failure } = experiment
  const live = ExperimentLifecycle.of(experiment.status).isLive

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 divide-line rounded-lg border border-line bg-surface shadow-panel max-md:[&>*:nth-child(-n+2)]:border-b max-md:[&>*:nth-child(-n+2)]:border-line md:grid-cols-4 md:divide-x">
        <Fact icon={Cpu} label="Hardware">
          <DeviceBadge device={experiment.device} />
        </Fact>
        <Fact icon={Hash} label="Seed">
          <span className="metric">{experiment.seed}</span>
        </Fact>
        <Fact icon={Clock3} label={live ? 'Running for' : 'Duration'}>
          <span className="metric">{formatDuration(runDuration(experiment))}</span>
          {live && experiment.status === 'RUNNING' && <StatusDot tone="info" pulse className="ml-2" />}
        </Fact>
        <Fact icon={Package} label="Module">
          <span className="truncate font-mono text-[12px]">{implementation.moduleKey}</span>
          <span className="ml-1.5 rounded bg-surface-hover px-1 font-mono text-[11px] text-fg-muted">v{implementation.version}</span>
        </Fact>
      </div>

      {failure && (
        <div role="alert" className="flex animate-rise gap-3 rounded-lg border border-bad/30 bg-bad/5 p-4 text-[13px]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" aria-hidden />
          <div className="grid gap-1">
            <p className="font-medium text-fg">
              {FAILURE_REASON_LABEL[failure.reason]} <span className="font-mono text-[11px] text-fg-muted">{failure.reason}</span>
            </p>
            <p className="font-mono text-[12px] whitespace-pre-wrap text-fg-muted">{failure.message}</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <Panel title="Run">
          <KeyValueList
            items={[
              { label: 'Module', value: `${implementation.moduleKey} @ ${implementation.version}`, mono: true },
              {
                label: 'Paper',
                value: paper ? <Link to={`/papers/${paper.slug}`} className="text-accent hover:underline">{paper.shortName}</Link> : 'Diagnostics',
              },
              { label: 'Config hash', value: <span title={experiment.configSha256}>{shortId(experiment.configSha256, 16)}</span>, mono: true },
              {
                label: 'Git commit',
                value: experiment.gitCommit ? `${shortId(experiment.gitCommit, 10)}${experiment.gitDirty ? ' (dirty)' : ''}` : '—',
                mono: true,
              },
              {
                label: 'Rerun of',
                value: experiment.rerunOfId ? (
                  <Link to={`/experiments/${experiment.rerunOfId}`} className="font-mono text-accent hover:underline">
                    {shortId(experiment.rerunOfId)}
                  </Link>
                ) : '—',
              },
              { label: 'Created', value: formatDateTime(experiment.timestamps.createdAt) },
              { label: 'Started', value: formatDateTime(experiment.timestamps.startedAt) },
              { label: 'Experiment id', value: experiment.id, mono: true },
            ]}
          />
        </Panel>

        <Panel title="Timeline" description={`${experiment.transitions.length} transitions`}>
          <ol className="relative grid gap-4">
            {experiment.transitions.map((transition, i) => {
              const lifecycle = ExperimentLifecycle.of(transition.to)
              const previous = experiment.transitions[i - 1]
              const gap = previous ? new Date(transition.at).getTime() - new Date(previous.at).getTime() : null
              const lastItem = i === experiment.transitions.length - 1
              return (
                <li key={`${transition.to}-${transition.at}`} className="stagger relative grid grid-cols-[auto_1fr] gap-x-3 text-[13px]" style={stagger(i)}>
                  {/* connector line down to the next step */}
                  {!lastItem && <span aria-hidden className="absolute top-4 bottom-[-1rem] left-[3.5px] w-px bg-line" />}
                  <StatusDot tone={lifecycle.tone} pulse={lastItem && transition.to === 'RUNNING'} className="mt-1.5" />
                  <div className={cn(!lastItem && 'opacity-90')}>
                    <p className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-fg">{lifecycle.label}</span>
                      {gap !== null && <span className="metric text-[11px] text-fg-muted">+{formatDuration(gap)}</span>}
                    </p>
                    <p className="metric text-[12px] text-fg-muted">{formatDateTime(transition.at)}</p>
                    {transition.reason && <p className="mt-0.5 text-[12px] text-fg-muted">{transition.reason}</p>}
                  </div>
                </li>
              )
            })}
          </ol>
        </Panel>
      </div>
    </div>
  )
}
