/*
 * WHAT THIS FILE IS FOR
 * Pure comparison logic for N experiments, kept out of React so it can be unit-tested:
 *   configRows()  - one row per config key (union over all runs), flagged when the values differ
 *   metricRows()  - one row per summary metric, a value per run, grouped by evidence class;
 *                   a metric reported with different evidence classes in different runs is kept
 *                   as separate rows (never compare "measured" against "simulated" in one row)
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ComparePage -> fetch details + metrics for ?ids= -> new ExperimentComparison(runs) -> tables.
 *
 * ON THE FRONTEND
 *   The two tables on /compare: "Config" (differences highlighted) and "Metrics" (per evidence class).
 */
import type { EvidenceClass, ExperimentDetail, MetricsResponse } from '@/types/api'
import { formatMetricName } from '@/utils/format'

export interface ComparedRun {
  experiment: ExperimentDetail
  metrics: MetricsResponse | undefined // undefined while loading or on error
}

export interface ConfigRow {
  key: string
  values: (string | undefined)[] // display text per run; undefined = key absent in that run
  differs: boolean
}

export interface MetricRow {
  id: string // name{tags}|evidence
  label: string
  unit: string
  evidenceClass: EvidenceClass
  values: (number | undefined)[]
}

const EVIDENCE_ORDER: EvidenceClass[] = ['MEASURED_CPU', 'MEASURED_MPS', 'SIMULATED', 'ANALYTICAL', 'PAPER_REPORTED']

function display(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value)
}

export class ExperimentComparison {
  constructor(private readonly runs: readonly ComparedRun[]) {}

  get experiments(): ExperimentDetail[] {
    return this.runs.map((r) => r.experiment)
  }

  /** Config keys plus seed/device/module, so every input that affects a run is compared. */
  configRows(): ConfigRow[] {
    const inputs = this.runs.map(({ experiment: e }) => ({
      module: `${e.implementation.moduleKey}@${e.implementation.version}`,
      device: e.device,
      seed: e.seed,
      ...Object.fromEntries(Object.entries(e.config).map(([k, v]) => [`config.${k}`, v])),
      ...Object.fromEntries(Object.entries(e.workload).map(([k, v]) => [`workload.${k}`, v])),
    })) as Record<string, unknown>[]

    const keys = [...new Set(inputs.flatMap((i) => Object.keys(i)))]
    return keys.map((key) => {
      const values = inputs.map((i) => (key in i ? display(i[key]) : undefined))
      return { key, values, differs: new Set(values).size > 1 }
    })
  }

  /** Summary metrics as rows, sorted by evidence class then name. */
  metricRows(): MetricRow[] {
    const rows = new Map<string, MetricRow>()
    this.runs.forEach((run, index) => {
      for (const metric of run.metrics?.summary ?? []) {
        const name = formatMetricName(metric)
        const id = `${name}|${metric.evidenceClass}`
        const row = rows.get(id) ?? {
          id,
          label: name,
          unit: metric.unit,
          evidenceClass: metric.evidenceClass,
          values: this.runs.map(() => undefined),
        }
        row.values[index] = metric.value
        rows.set(id, row)
      }
    })
    return [...rows.values()].sort(
      (a, b) => EVIDENCE_ORDER.indexOf(a.evidenceClass) - EVIDENCE_ORDER.indexOf(b.evidenceClass) || a.label.localeCompare(b.label),
    )
  }
}
