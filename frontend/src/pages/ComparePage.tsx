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
 *   Column headers are the runs (name + status). Changed inputs have a tinted background.
 */
import { useQueries } from '@tanstack/react-query'
import { GitCompareArrows } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { EvidenceBadge } from '@/components/common/EvidenceBadge'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Panel } from '@/components/ui/Panel'
import { ExperimentComparison } from '@/features/comparison/ExperimentComparison'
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
        <EmptyState icon={GitCompareArrows} title="Pick at least two experiments" description="Tick two or more rows in the experiments table, then press Compare.">
          <Link to="/experiments" className={buttonClasses({ size: 'sm' })}>Go to experiments</Link>
        </EmptyState>
      </>
    )
  }

  const failed = details.find((q) => q.error)
  if (failed?.error) return <p className="text-[13px] text-rose-600">{describeError(failed.error)}</p>
  if (details.some((q) => !q.data)) return <p className="text-[13px] text-fg-muted">Loading experiments…</p>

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
        {runs.map((e) => (
          <th key={e.id} scope="col" className="px-3 py-2 font-medium">
            <Link to={`/experiments/${e.id}`} className="block truncate text-fg hover:underline">{e.name}</Link>
            <span className="mt-1 flex items-center gap-2">
              <StatusBadge status={e.status} />
              <span className="font-mono text-[11px]">{shortId(e.id)}</span>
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
            <label className="flex items-center gap-2 text-[12px] text-fg-muted">
              <input type="checkbox" checked={onlyDiffs} onChange={(e) => setOnlyDiffs(e.target.checked)} className="size-3.5" />
              Only differences
            </label>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <caption className="sr-only">Experiment inputs</caption>
              {header}
              <tbody>
                {configRows.map((row) => (
                  <tr key={row.key} className={cn('border-b border-line last:border-b-0', row.differs && 'bg-amber-500/5')}>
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
            <p className="p-4 text-[13px] text-fg-muted">None of these runs reported summary metrics.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <caption className="sr-only">Summary metrics</caption>
                {header}
                <tbody>
                  {metricRows.map((row) => (
                    <tr key={row.id} className="border-b border-line last:border-b-0">
                      <th scope="row" className="px-3 py-1.5 text-left font-normal">
                        <span className="block font-mono text-[12px]">{row.label}</span>
                        <span className="mt-1 inline-block"><EvidenceBadge evidence={row.evidenceClass} /></span>
                      </th>
                      {row.values.map((v, i) => (
                        <td key={runs[i]?.id ?? i} className="px-3 py-1.5 tabular-nums">
                          {v === undefined ? <span className="text-fg-muted">—</span> : formatNumber(v, row.unit)}
                        </td>
                      ))}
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
