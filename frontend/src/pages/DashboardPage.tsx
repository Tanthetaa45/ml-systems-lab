/*
 * WHAT THIS FILE IS FOR
 * The home page (/): a hero with live system status, animated statistics from the real catalog
 * API, the paper library, how a run flows through the system, the evidence classes, and the
 * roadmap. Everything shown is real data or clearly labelled as upcoming.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   useBackendHealth() -> GET /actuator/health every 5 s (shared with sidebar + top bar)
 *   useQuery(papersQueryOptions()) -> GET /api/papers -> counts + paper strip
 */
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BookOpen,
  Boxes,
  CircleCheck,
  Command,
  Database,
  FlaskConical,
  Layers,
  Rocket,
  Server,
  ShieldCheck,
  Workflow,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { AnimatedNumber } from '@/components/common/AnimatedNumber'
import { buttonClasses } from '@/components/common/button'
import { EvidenceBadge } from '@/components/common/EvidenceBadge'
import { GlassCard } from '@/components/common/GlassCard'
import { Kbd } from '@/components/common/Kbd'
import { Reveal } from '@/components/common/Reveal'
import { type DotTone, StatusDot } from '@/components/common/StatusDot'
import { PaperCard, PaperCardSkeleton } from '@/features/papers/PaperCard'
import { MILESTONES, type MilestoneStatus } from '@/features/roadmap/milestones'
import { type BackendState, useBackendHealth } from '@/hooks/useBackendHealth'
import { papersQueryOptions } from '@/services/api/papers'
import type { EvidenceClass } from '@/types/api'
import { cn } from '@/utils/cn'
import { EVIDENCE } from '@/utils/evidence'
import { modifierKeyLabel } from '@/utils/platform'

const BACKEND_ROW: Record<BackendState, { text: string; tone: DotTone }> = {
  checking: { text: 'Checking', tone: 'muted' },
  up: { text: 'Operational', tone: 'ok' },
  down: { text: 'Degraded', tone: 'warn' },
  unreachable: { text: 'Unreachable', tone: 'bad' },
}

const FLOW: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Command, title: 'Configure', text: 'Pick a module; its form is generated from the JSON Schema.' },
  { icon: Server, title: 'Queue', text: 'Spring Boot validates it and stores it in Postgres as QUEUED.' },
  { icon: Workflow, title: 'Run', text: 'The Python worker runs it in its own process, seeded.' },
  { icon: ShieldCheck, title: 'Measure', text: 'Logs, metrics and artifacts stream back, each with evidence.' },
]

const EVIDENCE_ORDER: EvidenceClass[] = ['MEASURED_CPU', 'MEASURED_MPS', 'SIMULATED', 'ANALYTICAL', 'PAPER_REPORTED']

export function DashboardPage() {
  const { state, data: health } = useBackendHealth()
  const papers = useQuery(papersQueryOptions())
  const paperCount = papers.data?.length ?? 0
  const moduleCount = papers.data?.reduce((sum, paper) => sum + paper.moduleCount, 0) ?? 0
  const backend = BACKEND_ROW[state]
  const components = health?.components ?? {}

  return (
    <div className="space-y-20">
      {/* ------------------------------------------------------------ hero */}
      <section className="relative">
        <div className="grid items-center gap-10 lg:grid-cols-[1.25fr_1fr]">
          <Reveal>
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-700 dark:text-violet-300">
              <StatusDot tone="info" pulse />
              Milestone 2a · experiment infrastructure in progress
            </div>
            <h1 className="mt-6 text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Reproduce ML-systems papers.
              <br />
              <span className="text-gradient">Measure honestly.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              Implement ideas from PagedAttention, ZeRO, Orca, TVM and FlexGen, run them on an Apple Silicon laptop, and
              compare results where every number says how it was obtained.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/papers" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
                Browse papers
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <span className={cn(buttonClasses({ variant: 'secondary', size: 'lg' }), 'pointer-events-none')}>
                Press
                <span className="flex gap-1">
                  <Kbd>{modifierKeyLabel()}</Kbd>
                  <Kbd>K</Kbd>
                </span>
                to jump anywhere
              </span>
            </div>
          </Reveal>

          <Reveal delay={150}>
            <div className="relative">
              <div aria-hidden className="absolute -inset-6 rounded-[2rem] bg-linear-to-br from-violet-500/25 via-fuchsia-500/10 to-cyan-400/25 blur-3xl" />
              <GlassCard className="animate-float p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold tracking-wider text-zinc-500 uppercase">System status</div>
                    <div className="mt-1 text-lg font-semibold">{state === 'up' ? 'All systems go' : backend.text}</div>
                  </div>
                  <span
                    className={cn(
                      'flex size-10 items-center justify-center rounded-xl',
                      state === 'up'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'bg-zinc-500/10 text-zinc-500',
                    )}
                  >
                    <CircleCheck className="size-5" aria-hidden />
                  </span>
                </div>
                <ul className="mt-6 space-y-3 text-sm" role="status">
                  <StatusRow icon={Server} label="Backend API" value={backend.text} tone={backend.tone} pulse={state === 'up'} />
                  <StatusRow
                    icon={Database}
                    label="PostgreSQL"
                    value={components.db?.status ?? '—'}
                    tone={components.db?.status === 'UP' ? 'ok' : 'muted'}
                  />
                  <StatusRow
                    icon={Layers}
                    label="Disk space"
                    value={components.diskSpace?.status ?? '—'}
                    tone={components.diskSpace?.status === 'UP' ? 'ok' : 'muted'}
                  />
                  <StatusRow icon={Workflow} label="Python worker" value="Links in M2b" tone="muted" />
                </ul>
                <div className="mt-6 rounded-xl bg-zinc-900/[0.03] p-3 font-mono text-[11px] leading-relaxed text-zinc-500 dark:bg-white/[0.03]">
                  GET /actuator/health · polled every 5 s
                </div>
              </GlassCard>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ stats */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat delay={0} icon={BookOpen} label="Papers in the catalog">
          {papers.isPending ? '–' : <AnimatedNumber value={paperCount} />}
        </Stat>
        <Stat delay={80} icon={Boxes} label="Runnable modules">
          {papers.isPending ? '–' : <AnimatedNumber value={moduleCount} />}
          <span className="ml-2 align-middle text-xs font-normal text-zinc-500">sync in M2b</span>
        </Stat>
        <Stat delay={160} icon={FlaskConical} label="Experiments">
          <span className="text-zinc-400">—</span>
          <span className="ml-2 align-middle text-xs font-normal text-zinc-500">API next</span>
        </Stat>
        <Stat delay={240} icon={ShieldCheck} label="Evidence classes">
          <AnimatedNumber value={EVIDENCE_ORDER.length} />
        </Stat>
      </section>

      {/* ------------------------------------------------------------ papers */}
      <section>
        <SectionHeading
          eyebrow="Library"
          title="Five landmark papers"
          action={
            <Link to="/papers" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
              View all <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {papers.isPending &&
            Array.from({ length: 5 }, (_, index) => <PaperCardSkeleton key={index} />)}
          {papers.data?.map((paper, index) => (
            <Reveal key={paper.slug} delay={index * 70} className="h-full">
              <PaperCard paper={paper} compact />
            </Reveal>
          ))}
          {papers.isError && (
            <GlassCard className="p-6 text-sm text-zinc-500 sm:col-span-2 lg:col-span-5">
              The catalog is unavailable. Start the backend with <code className="font-mono">make backend-run</code>.
            </GlassCard>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------ how a run flows */}
      <section>
        <SectionHeading eyebrow="Architecture" title="How a run flows" />
        <div className="grid gap-4 md:grid-cols-4">
          {FLOW.map((step, index) => {
            const Icon = step.icon
            return (
              <Reveal key={step.title} delay={index * 90} className="relative h-full">
                <GlassCard className="h-full p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-linear-to-br from-violet-500/15 to-cyan-400/15 text-violet-600 ring-1 ring-violet-500/20 dark:text-violet-300">
                      <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <span className="font-mono text-xs text-zinc-400">0{index + 1}</span>
                  </div>
                  <h3 className="mt-4 font-semibold">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{step.text}</p>
                </GlassCard>
                {index < FLOW.length - 1 && (
                  <ArrowRight
                    className="absolute top-1/2 -right-3.5 z-10 hidden size-5 -translate-y-1/2 text-violet-400/70 md:block"
                    aria-hidden
                  />
                )}
              </Reveal>
            )
          })}
        </div>
      </section>

      {/* ------------------------------------------------------------ evidence */}
      <section>
        <SectionHeading eyebrow="Measurement honesty" title="Every number declares its evidence" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {EVIDENCE_ORDER.map((evidence, index) => (
            <Reveal key={evidence} delay={index * 60} className="h-full">
              <GlassCard className="h-full p-5">
                <EvidenceBadge evidence={evidence} />
                <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{EVIDENCE[evidence].description}</p>
              </GlassCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ roadmap */}
      <section>
        <SectionHeading eyebrow="Roadmap" title="Where the lab is going" />
        <GlassCard spotlight={false} className="p-6 sm:p-8">
          <ol className="relative space-y-1">
            <span aria-hidden className="absolute top-2 bottom-2 left-[11px] w-px bg-linear-to-b from-emerald-500/60 via-violet-500/40 to-transparent" />
            {MILESTONES.map((milestone, index) => (
              <li key={milestone.id}>
                <Reveal delay={Math.min(index, 6) * 50} className="relative flex gap-5 rounded-xl py-3 pr-3">
                  <MilestoneMarker status={milestone.status} />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-zinc-400">M{milestone.id}</span>
                      <span className="font-medium">{milestone.title}</span>
                      {milestone.status === 'active' && (
                        <span className="rounded-full bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-violet-500/25 dark:text-violet-300">
                          In progress
                        </span>
                      )}
                      {milestone.status === 'done' && (
                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300">
                          Done
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{milestone.summary}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </GlassCard>
      </section>

      <Reveal>
        <GlassCard className="relative overflow-hidden p-8 text-center sm:p-12">
          <div aria-hidden className="absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-violet-500/25 blur-3xl" />
          <Rocket className="relative mx-auto size-8 text-violet-500" aria-hidden />
          <h2 className="relative mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
            Next up: <span className="text-gradient">the experiment API</span>
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-zinc-600 dark:text-zinc-400">
            Create, submit, cancel and rerun experiments over HTTP, with the state machine you already built enforcing
            every transition.
          </p>
        </GlassCard>
      </Reveal>
    </div>
  )
}

// ------------------------------------------------------------------ small pieces used above

function StatusRow(props: { icon: LucideIcon; label: string; value: string; tone: DotTone; pulse?: boolean }) {
  const Icon = props.icon
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-8 items-center justify-center rounded-lg bg-zinc-900/[0.04] text-zinc-500 dark:bg-white/[0.04]">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="flex-1 text-zinc-600 dark:text-zinc-400">{props.label}</span>
      <span className="flex items-center gap-2 font-medium">
        <StatusDot tone={props.tone} pulse={props.pulse ?? false} />
        {props.value}
      </span>
    </li>
  )
}

function Stat({ icon: Icon, label, delay, children }: { icon: LucideIcon; label: string; delay: number; children: ReactNode }) {
  return (
    <Reveal delay={delay} className="h-full">
      <GlassCard interactive className="h-full p-5">
        <Icon className="size-5 text-violet-500 dark:text-violet-400" aria-hidden />
        <div className="mt-4 text-3xl font-semibold tracking-tight">{children}</div>
        <div className="mt-1 text-sm text-zinc-500">{label}</div>
      </GlassCard>
    </Reveal>
  )
}

function SectionHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
  return (
    <Reveal className="mb-6 flex items-end justify-between gap-4">
      <div>
        <div className="text-xs font-semibold tracking-wider text-violet-600 uppercase dark:text-violet-400">{eyebrow}</div>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight">{title}</h2>
      </div>
      {action}
    </Reveal>
  )
}

function MilestoneMarker({ status }: { status: MilestoneStatus }) {
  if (status === 'done') {
    return (
      <span className="relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
        <CircleCheck className="size-4" aria-hidden />
      </span>
    )
  }
  if (status === 'active') {
    return (
      <span className="relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-violet-500/15 ring-2 ring-violet-500">
        <StatusDot tone="info" pulse />
      </span>
    )
  }
  return <span className="relative z-10 mt-0.5 size-6 shrink-0 rounded-full border-2 border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950" />
}
