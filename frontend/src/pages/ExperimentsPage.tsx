/*
 * WHAT THIS FILE IS FOR
 * The experiments area (/experiments). The experiment REST API is the next backend step, so this
 * page shows the table layout it will fill, an honest "arrives next" state, and a legend of the six
 * experiment states from the Java state machine. No fake rows.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Next: GET /api/experiments?status=&paperSlug=&page=&size= (ExperimentController, Milestone 2a).
 */
import { FlaskConical, Plus, Timer } from 'lucide-react'
import { Link } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { GlassCard } from '@/components/common/GlassCard'
import { PageHeader } from '@/components/common/PageHeader'
import { Reveal } from '@/components/common/Reveal'
import { StatusBadge } from '@/components/common/StatusBadge'
import type { ExperimentStatus } from '@/types/api'

const STATES: { status: ExperimentStatus; text: string }[] = [
  { status: 'CREATED', text: 'Saved as a draft; not eligible to run yet.' },
  { status: 'QUEUED', text: 'Waiting for the scheduler to hand it to the worker.' },
  { status: 'RUNNING', text: 'The worker confirmed the child process started.' },
  { status: 'COMPLETED', text: 'Exited cleanly; all events ingested.' },
  { status: 'FAILED', text: 'Error, crash, dispatch failure or lost heartbeat; has a reason.' },
  { status: 'CANCELLED', text: 'Stopped by the user, confirmed by the worker.' },
]

const COLUMNS = ['Name', 'Module', 'Status', 'Started', 'Duration']

export function ExperimentsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Runs"
        icon={FlaskConical}
        title="Experiments"
        description="Every run of a module with a specific config, workload and seed: queued, executed by the worker, and measured."
        actions={
          <Link to="/experiments/new" className={buttonClasses({ variant: 'primary' })}>
            <Plus className="size-4" aria-hidden />
            New experiment
          </Link>
        }
      />

      <Reveal delay={80}>
        <GlassCard spotlight={false} className="overflow-hidden">
          <div className="hidden grid-cols-[2fr_2fr_1fr_1fr_1fr] gap-4 border-b border-zinc-900/5 px-6 py-3 text-xs font-semibold tracking-wider text-zinc-500 uppercase md:grid dark:border-white/5">
            {COLUMNS.map((column) => (
              <span key={column}>{column}</span>
            ))}
          </div>
          <EmptyState
            icon={Timer}
            title="The experiment API arrives next"
            description="This table fills from GET /api/experiments once the ExperimentService and controller land in the next backend step: filters, pagination and live status included."
          />
        </GlassCard>
      </Reveal>

      <section className="mt-14">
        <Reveal className="mb-5">
          <div className="text-xs font-semibold tracking-wider text-violet-600 uppercase dark:text-violet-400">State machine</div>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight">The life of an experiment</h2>
        </Reveal>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STATES.map((state, index) => (
            <Reveal key={state.status} delay={index * 60} className="h-full">
              <GlassCard className="h-full p-5">
                <StatusBadge status={state.status} />
                <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{state.text}</p>
              </GlassCard>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  )
}
