/*
 * WHAT THIS FILE IS FOR
 * /compare?ids=a,b,c : side-by-side view of 2+ experiments. Inputs first (config, workload,
 * seed, device; rows that differ are highlighted, "only differences" hides the rest), then
 * summary metrics, one row per metric and evidence class, a column per run.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Experiments table (tick rows -> Compare) -> ?ids= -> GET /api/experiments/{id} and
 *   GET /api/experiments/{id}/metrics for each (in parallel) -> ExperimentComparison -> tables.
 *
 * ON THE FRONTEND
 *   Column headers are the runs (name + status); the first run is the reference. Changed inputs
 *   have a tinted background. Each metric cell after the first shows a coloured delta badge vs the
 *   reference (green = better, red = worse, grey = within 0.5% noise), direction inferred from the
 *   metric's name and unit. Skeleton tables while loading.
 */
import { useQueries } from '@tanstack/react-query'
import { GitCompareArrows, ServerCrash } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { DeltaBadge } from '@/components/common/DeltaBadge'
import { EmptyState } from '@/components/common/EmptyState'
import { EvidenceBadge } from '@/components/common/EvidenceBadge'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Panel } from '@/components/ui/Panel'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Switch } from '@/components/ui/Switch'
import { ExperimentComparison } from '@/features/comparison/ExperimentComparison'
import { MetricDelta } from '@/features/metrics/MetricDelta'
import { experimentMetricsQueryOptions, experimentQueryOptions } from '@/services/api/experiments'
import { describeError } from '@/services/http-client'
import type { ExperimentDetail } from '@/types/api'
import { cn } from '@/utils/cn'
import { formatNumber, shortId } from '@/utils/format'

export function ComparePage() {
  const [params] = useSearchParams()
  const ids = useMemo(() => [...new Set((params.get('ids') ?? '').split(',').filter(Boolean))], [params])
  const [onlyDiffs, setOnlyDiffs] = useState(false)

  const details = useQueries({ queries: ids.map((id) => experimentQueryOptions(id)) })
  const metrics = useQueries({ queries: ids.map((id) => experimentMetricsQueryOptions(id, false)) })

  if (ids.length < 2) {
    return (
      <>
        <PageHeader title="Compare" description="Side-by-side inputs and results." />
        <EmptyState
          icon={GitCompareArrows}
          title="Pick at least two experiments"
          description="Tick two or more rows in the experiments table, then press Compare. Inputs that differ are highlighted and every metric gets a delta against the first run."
          context={`?ids=${ids.join(',') || '∅'} · need ≥ 2`}
        >
          <Link to="/experiments" className={buttonClasses({ size: 'sm' })}>Go to experiments</Link>
        </EmptyState>
      </>
    )
  }

  const failed = details.find((q) => q.error)
  if (failed?.error) {
    return (
      <>
        <PageHeader title="Compare" description="Side-by-side inputs and results." />
        <EmptyState icon={ServerCrash} tone="danger" title="Couldn’t load one of the experiments" description={describeError(failed.error)} context={`GET /api/experiments/{id} for ${ids.length} ids`}>
          <Link to="/experiments" className={buttonClasses({ size: 'sm' })}>Back to experiments</Link>
        </EmptyState>
      </>
    )
  }
  if (details.some((q) => !q.data)) return <CompareSkeleton runs={ids.length} />

  const comparison = new ExperimentComparison(
    details.map((q, i) => ({ experiment: q.data as ExperimentDetail, metrics: metrics[i]?.data })),
  )
  const configRows = comparison.configRows().filter((r) => !onlyDiffs || r.differs)
  const metricRows = comparison.metricRows()
  const runs = comparison.experiments

  const header = (
    <thead>
      <tr className="border-b border-line text-left text-[12px] text-fg-muted">
        <th scope="col" className="w-48 px-3 py-2 font-medium">Field</th>
        {runs.map((e, i) => (
          <th key={e.id} scope="col" className="px-3 py-2 font-medium">
            <Link to={`/experiments/${e.id}`} className="block truncate text-fg hover:underline">{e.name}</Link>
            <span className="mt-1 flex items-center gap-2">
              <StatusBadge status={e.status} />
              <span className="font-mono text-[11px]">{shortId(e.id)}</span>
              {i === 0 && <span className="rounded border border-baseline/40 px-1 text-[10px] font-medium tracking-wide text-baseline uppercase">ref</span>}
            </span>
          </th>
        ))}
      </tr>
    </thead>
  )

  return (
    <>
      <PageHeader title="Compare" description={`${runs.length} experiments side by side.`} />
      <div className="grid gap-4">
        <Panel
          title="Inputs"
          padded={false}
          actions={
            <span className="flex items-center gap-2 text-[12px] text-fg-muted">
              <Switch checked={onlyDiffs} onChange={setOnlyDiffs} label="Only differences" />
              Only differences
            </span>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <caption className="sr-only">Experiment inputs</caption>
              {header}
              <tbody>
                {configRows.map((row) => (
                  <tr key={row.key} className={cn('border-b border-line transition-colors last:border-b-0 hover:bg-surface-hover', row.differs && 'bg-warn/5')}>
                    <th scope="row" className="px-3 py-1.5 text-left font-mono text-[12px] font-normal text-fg-muted">{row.key}</th>
                    {row.values.map((v, i) => (
                      <td key={runs[i]?.id ?? i} className={cn('px-3 py-1.5 font-mono text-[12px]', row.differs && 'text-fg font-medium')}>
                        {v ?? <span className="text-fg-muted">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
                {configRows.length === 0 && (
                  <tr><td colSpan={runs.length + 1} className="px-3 py-3 text-fg-muted">All inputs are identical.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Summary metrics" description="One row per metric and evidence class; different evidence classes are never merged" padded={false}>
          {metricRows.length === 0 ? (
            <EmptyState icon={GitCompareArrows} title="No summary metrics to compare" description="None of these runs reported scalar metrics yet. Live runs fill this table as they finish." context="summary: 0 across all runs" className="m-4" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <caption className="sr-only">Summary metrics</caption>
                {header}
                <tbody>
                  {metricRows.map((row) => (
                    <tr key={row.id} className="border-b border-line transition-colors last:border-b-0 hover:bg-surface-hover">
                      <th scope="row" className="px-3 py-1.5 text-left font-normal">
                        <span className="block font-mono text-[12px]">{row.label}</span>
                        <span className="mt-1 inline-block"><EvidenceBadge evidence={row.evidenceClass} /></span>
                      </th>
                      {row.values.map((v, i) => {
                        const ref = row.values[0]
                        return (
                          <td key={runs[i]?.id ?? i} className="px-3 py-1.5">
                            {v === undefined ? (
                              <span className="text-fg-muted">—</span>
                            ) : (
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="metric">{formatNumber(v, row.unit)}</span>
                                {i > 0 && ref !== undefined && <DeltaBadge delta={MetricDelta.between(row.label, row.unit, ref, v)} />}
                              </span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}

/** Two panels with the same table geometry as the loaded page: one column per requested run. */
function CompareSkeleton({ runs }: { runs: number }) {
  const columns = [{ width: 'w-32' }, ...Array.from({ length: runs }, () => ({ width: 'w-24' }))]
  return (
    <div role="status" aria-label="Loading experiments">
      <PageHeader title="Compare" description={`Loading ${runs} experiments…`} />
      <div className="grid gap-4">
        <Panel title="Inputs" padded={false}><TableSkeleton columns={columns} rows={6} /></Panel>
        <Panel title="Summary metrics" padded={false}><TableSkeleton columns={columns} rows={4} /></Panel>
      </div>
    </div>
  )
}
