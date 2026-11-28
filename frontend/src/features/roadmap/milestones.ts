/*
 * WHAT THIS FILE IS FOR
 * The project roadmap (docs/milestones/roadmap.md) as data for the dashboard timeline.
 * Update `status` here as milestones are finished.
 */
export type MilestoneStatus = 'done' | 'active' | 'planned'

export interface Milestone {
  id: string
  title: string
  summary: string
  status: MilestoneStatus
}

export const MILESTONES: readonly Milestone[] = [
  { id: '1', title: 'Foundation', summary: 'Postgres, backend, worker and frontend boot, report health, and pass CI.', status: 'done' },
  { id: '2a', title: 'Experiment infrastructure · backend', summary: 'Schema, paper catalog, experiment state machine and REST API.', status: 'active' },
  { id: '2b', title: 'Worker & pipeline', summary: 'Module registry, subprocess runs, ordered events, scheduler and watchdog.', status: 'planned' },
  { id: '3', title: 'PagedAttention', summary: 'Block allocator, copy-on-write, prefix cache and fragmentation study.', status: 'planned' },
  { id: '4', title: 'Frontend dashboard', summary: 'Live monitoring, schema-driven forms, charts with evidence badges.', status: 'planned' },
  { id: '5', title: 'ZeRO', summary: 'Partitioned optimizer state across processes; memory accounting.', status: 'planned' },
  { id: '6', title: 'Orca', summary: 'Discrete-event serving simulator: iteration- vs request-level scheduling.', status: 'planned' },
  { id: '7', title: 'TVM', summary: 'Tiny graph compiler: IR, fusion, memory planning, CPU executor.', status: 'planned' },
  { id: '8', title: 'FlexGen', summary: 'Offloading cost model, LP policy search, 4-bit quantization.', status: 'planned' },
  { id: '9', title: 'Final engineering', summary: 'Reports, bit-for-bit reproducibility check, tagged release.', status: 'planned' },
]
