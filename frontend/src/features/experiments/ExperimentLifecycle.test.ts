/*
 * WHAT THIS FILE IS FOR
 * Checks the frontend lifecycle model agrees with ExperimentStatus.java: allowed transitions,
 * which statuses are live (polled) / terminal, and which actions each status offers.
 */
import { describe, expect, it } from 'vitest'

import { ExperimentLifecycle } from './ExperimentLifecycle'

describe('ExperimentLifecycle', () => {
  it('mirrors the backend transition table', () => {
    expect(ExperimentLifecycle.of('CREATED').canTransitionTo('QUEUED')).toBe(true)
    expect(ExperimentLifecycle.of('CREATED').canTransitionTo('RUNNING')).toBe(false)
    expect(ExperimentLifecycle.of('QUEUED').canTransitionTo('FAILED')).toBe(true)
    expect(ExperimentLifecycle.of('RUNNING').canTransitionTo('COMPLETED')).toBe(true)
    expect(ExperimentLifecycle.of('COMPLETED').canTransitionTo('RUNNING')).toBe(false)
  })

  it('marks only QUEUED and RUNNING as live, and the last three as terminal', () => {
    const live = ExperimentLifecycle.ORDER.filter((s) => ExperimentLifecycle.of(s).isLive)
    const terminal = ExperimentLifecycle.ORDER.filter((s) => ExperimentLifecycle.of(s).isTerminal)
    expect(live).toEqual(['QUEUED', 'RUNNING'])
    expect(terminal).toEqual(['COMPLETED', 'FAILED', 'CANCELLED'])
  })

  it('offers Submit only for drafts and Cancel only while cancellable and not yet requested', () => {
    expect(ExperimentLifecycle.of('CREATED').canSubmit).toBe(true)
    expect(ExperimentLifecycle.of('QUEUED').canSubmit).toBe(false)
    expect(ExperimentLifecycle.of('RUNNING').canCancel(false)).toBe(true)
    expect(ExperimentLifecycle.of('RUNNING').canCancel(true)).toBe(false)
    expect(ExperimentLifecycle.of('FAILED').canCancel(false)).toBe(false)
  })

  it('returns the same instance for the same status', () => {
    expect(ExperimentLifecycle.of('RUNNING')).toBe(ExperimentLifecycle.of('RUNNING'))
  })
})
