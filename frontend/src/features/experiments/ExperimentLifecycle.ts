/*
 * WHAT THIS FILE IS FOR
 * The frontend's model of an experiment's state machine, mirroring ExperimentStatus.java:
 *     CREATED --submit--> QUEUED --> RUNNING --> COMPLETED | FAILED | CANCELLED
 * One immutable object per status (a "flyweight"), each knowing its label, colour, whether it is
 * still changing (so pages keep polling), and which user actions it allows. Components ask the
 * lifecycle instead of scattering `status === 'RUNNING' || ...` checks around the UI.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   API returns "status":"RUNNING" -> ExperimentLifecycle.of('RUNNING') -> badge colour, polling
 *   interval, which buttons (Submit / Cancel / Rerun) are shown.
 *
 * ON THE FRONTEND
 *   Status badges in the table and header, the action buttons on the detail page, and the live
 *   refresh of running experiments.
 */
import type { DotTone } from '@/components/common/StatusDot'
import type { ExperimentStatus, FailureReason } from '@/types/api'

export class ExperimentLifecycle {
  private static readonly ALL: ReadonlyMap<ExperimentStatus, ExperimentLifecycle> = new Map([
    ['CREATED', new ExperimentLifecycle('CREATED', 'Draft', 'muted', ['QUEUED', 'CANCELLED'])],
    ['QUEUED', new ExperimentLifecycle('QUEUED', 'Queued', 'info', ['RUNNING', 'CANCELLED', 'FAILED'])],
    ['RUNNING', new ExperimentLifecycle('RUNNING', 'Running', 'warn', ['COMPLETED', 'FAILED', 'CANCELLED'])],
    ['COMPLETED', new ExperimentLifecycle('COMPLETED', 'Completed', 'ok', [])],
    ['FAILED', new ExperimentLifecycle('FAILED', 'Failed', 'bad', [])],
    ['CANCELLED', new ExperimentLifecycle('CANCELLED', 'Cancelled', 'muted', [])],
  ])

  /** Statuses in lifecycle order, for filters and legends. */
  static readonly ORDER: readonly ExperimentStatus[] = ['CREATED', 'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED']

  // private constructor: the six instances above are the only ones that can exist.
  private constructor(
    readonly status: ExperimentStatus,
    readonly label: string,
    readonly tone: DotTone,
    private readonly targets: readonly ExperimentStatus[],
  ) {}

  /** The lifecycle object for a status string from the API. */
  static of(status: ExperimentStatus): ExperimentLifecycle {
    const lifecycle = ExperimentLifecycle.ALL.get(status)
    if (!lifecycle) throw new Error(`Unknown experiment status: ${status}`)
    return lifecycle
  }

  /** COMPLETED, FAILED and CANCELLED never change again. */
  get isTerminal(): boolean {
    return this.targets.length === 0
  }

  /** QUEUED or RUNNING: the worker may change it at any moment, so the UI keeps polling. */
  get isLive(): boolean {
    return this.status === 'QUEUED' || this.status === 'RUNNING'
  }

  canTransitionTo(target: ExperimentStatus): boolean {
    return this.targets.includes(target)
  }

  /** Submit is only for drafts (CREATED -> QUEUED). */
  get canSubmit(): boolean {
    return this.canTransitionTo('QUEUED')
  }

  /** Cancel is offered while it is still possible and not already asked for. */
  canCancel(cancelRequested: boolean): boolean {
    return this.canTransitionTo('CANCELLED') && !cancelRequested
  }

  /** A rerun copies config, workload and seed into a new experiment; allowed from any status. */
  get canRerun(): boolean {
    return true
  }
}

/** Human-readable failure reasons (FailureReason.java). */
export const FAILURE_REASON_LABEL: Record<FailureReason, string> = {
  MODULE_ERROR: 'The module raised an error',
  INVALID_CONFIG: 'The worker rejected the config',
  WORKER_UNAVAILABLE: 'The worker could not be reached',
  DISPATCH_REJECTED: 'The worker does not have this module version',
  DISPATCH_TIMEOUT: 'Dispatched but never started',
  HEARTBEAT_TIMEOUT: 'Started, then stopped sending heartbeats',
  CHILD_CRASHED: 'The run process crashed',
  OUT_OF_MEMORY: 'The run process ran out of memory',
  INTERNAL_ERROR: 'A bug on our side (backend or worker)',
}
