/*
 * WHAT THIS FILE IS FOR
 * The Overview tab of an experiment: what ran (module, workload, seed, device, config hash, git
 * commit), why it failed (if it did), and the status timeline from the transition history the
 * backend records on every state change.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentDetailPage -> GET /api/experiments/{id} -> <ExperimentOverview experiment />
 *
 * ON THE FRONTEND
 *   Left: the fact sheet. Right: "Created -> Queued -> Running -> Completed" with timestamps.
 *   A red panel at the top when status is FAILED.
 */
import { AlertTriangle } from 'lucide-react'
import { Link } from 'react-router'

import { StatusDot } from '@/components/common/StatusDot'
import { KeyValueList } from '@/components/ui/KeyValueList'
import { Panel } from '@/components/ui/Panel'
import type { ExperimentDetail } from '@/types/api'
import { formatDateTime, formatDuration, shortId } from '@/utils/format'

import { ExperimentLifecycle, FAILURE_REASON_LABEL } from './ExperimentLifecycle'

/** Wall-clock run time: start -> completion, or start -> now while running. */
function runDuration(experiment: ExperimentDetail): number | null {
  const { startedAt, completedAt } = experiment.timestamps
  if (!startedAt) return null
  const end = completedAt ? new Date(completedAt) : new Date()
  return end.getTime() - new Date(startedAt).getTime()
}

export function ExperimentOverview({ experiment }: { experiment: ExperimentDetail }) {
  const { implementation, paper, failure } = experiment

  return (
    <div className="grid gap-4">
      {failure && (
        <div role="alert" className="flex gap-3 rounded-lg border border-rose-500/30 bg-rose-500/5 p-4 text-[13px]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden />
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
              { label: 'Device', value: experiment.device, mono: true },
              { label: 'Seed', value: experiment.seed, mono: true },
              { label: 'Duration', value: formatDuration(runDuration(experiment)) },
              { label: 'Config hash', value: shortId(experiment.configSha256, 16), mono: true },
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
              { label: 'Experiment id', value: experiment.id, mono: true },
            ]}
          />
        </Panel>

        <Panel title="Timeline">
          <ol className="grid gap-3">
            {experiment.transitions.map((transition) => {
              const lifecycle = ExperimentLifecycle.of(transition.to)
              return (
                <li key={`${transition.to}-${transition.at}`} className="grid grid-cols-[auto_1fr] gap-x-2.5 text-[13px]">
                  <StatusDot tone={lifecycle.tone} className="mt-1.5" />
                  <div>
                    <p className="font-medium text-fg">{lifecycle.label}</p>
                    <p className="text-[12px] text-fg-muted tabular-nums">{formatDateTime(transition.at)}</p>
                    {transition.reason && <p className="text-[12px] text-fg-muted">{transition.reason}</p>}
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
