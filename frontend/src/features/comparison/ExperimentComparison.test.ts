/*
 * WHAT THIS FILE IS FOR
 * Checks the Compare page's logic: config rows are the union of keys with differences flagged,
 * and the same metric with different evidence classes never shares a row.
 */
import { describe, expect, it } from 'vitest'

import type { ExperimentDetail, MetricsResponse } from '@/types/api'

import { ExperimentComparison } from './ExperimentComparison'

function experiment(id: string, config: Record<string, unknown>, seed = 42): ExperimentDetail {
  return {
    id,
    name: id,
    status: 'COMPLETED',
    paper: null,
    implementation: { id: 'impl', moduleKey: 'diagnostics.dummy', version: '1.0.0' },
    config,
    configSha256: 'x',
    workload: { generator: 'synthetic', params: {} },
    seed,
    device: 'cpu',
    gitCommit: null,
    gitDirty: null,
    environment: null,
    rerunOfId: null,
    cancelRequested: false,
    failure: null,
    timestamps: { createdAt: '2026-12-17T10:00:00Z', queuedAt: null, startedAt: null, completedAt: null },
    transitions: [],
  }
}

function metrics(value: number, evidenceClass: 'MEASURED_CPU' | 'SIMULATED'): MetricsResponse {
  return { summary: [{ name: 'latency', value, unit: 'ms', evidenceClass, tags: {} }], series: [] }
}

describe('ExperimentComparison', () => {
  it('flags only the inputs that differ', () => {
    const comparison = new ExperimentComparison([
      { experiment: experiment('a', { steps: 10, lr: 0.1 }), metrics: undefined },
      { experiment: experiment('b', { steps: 20 }), metrics: undefined },
    ])
    const rows = Object.fromEntries(comparison.configRows().map((r) => [r.key, r]))
    expect(rows['config.steps']).toMatchObject({ values: ['10', '20'], differs: true })
    expect(rows['config.lr']).toMatchObject({ values: ['0.1', undefined], differs: true })
    expect(rows.seed?.differs).toBe(false)
  })

  it('keeps evidence classes in separate metric rows', () => {
    const comparison = new ExperimentComparison([
      { experiment: experiment('a', {}), metrics: metrics(5, 'MEASURED_CPU') },
      { experiment: experiment('b', {}), metrics: metrics(3, 'SIMULATED') },
    ])
    expect(comparison.metricRows().map((r) => [r.evidenceClass, r.values])).toEqual([
      ['MEASURED_CPU', [5, undefined]],
      ['SIMULATED', [undefined, 3]],
    ])
  })
})
