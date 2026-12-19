/*
 * WHAT THIS FILE IS FOR
 * The front door (/): says plainly what this site is (a self-study lab that rebuilds five ML-systems
 * papers at laptop scale) and what it is not (a product, or an official artefact of the papers).
 * A full-bleed page outside the app shell: hero over a drifting wall of paper pages, the method in
 * three steps, the reading list, the evidence-label promise, and a study-purpose disclaimer.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   router "/" -> LandingPage (static; works with the backend offline)
 *   "Open the lab" -> /dashboard (AppShell), reading-list rows -> /papers/:slug
 *
 * ON THE FRONTEND
 *   ┌ logo · Papers · Experiments · theme · [Open the lab] ┐
 *   │ "For study" chip, headline, intro, CTAs   ░ tilted wall of paper pages ░ │
 *   │ 01 Read · 02 Rebuild · 03 Measure                                         │
 *   │ Reading list (5 papers, milestone, tags)   Evidence classes   Disclaimer  │
 */
import { ArrowRight, ArrowUpRight, BookOpenText, Code2, FlaskConical, Gauge, GraduationCap, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EvidenceBadge } from '@/components/common/EvidenceBadge'
import { type DotTone, StatusDot } from '@/components/common/StatusDot'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { PaperMarquee } from '@/components/landing/PaperMarquee'
import { PaperSheet } from '@/features/landing/PaperSheet'
import { PaperProfile } from '@/features/papers/PaperProfile'
import { MILESTONES, type MilestoneStatus } from '@/features/roadmap/milestones'
import type { EvidenceClass } from '@/types/api'
import { cn } from '@/utils/cn'
import { EVIDENCE } from '@/utils/evidence'
import { stagger } from '@/utils/motion'

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: BookOpenText,
    title: 'Read the paper',
    body: 'Start from the original text. Each paper gets study notes: the problem, the key idea, and the exact claims worth checking.',
  },
  {
    icon: Code2,
    title: 'Rebuild the system',
    body: 'Reimplement the core mechanism from scratch, small enough to run on a laptop CPU or Apple GPU, next to a naive baseline.',
  },
  {
    icon: Gauge,
    title: 'Measure it honestly',
    body: 'Run tracked, seeded experiments, compare baseline vs optimized, and label every number with how it was obtained.',
  },
]

const EVIDENCE_ORDER: EvidenceClass[] = ['MEASURED_CPU', 'MEASURED_MPS', 'SIMULATED', 'ANALYTICAL', 'PAPER_REPORTED']
const MILESTONE_TONE: Record<MilestoneStatus, DotTone> = { done: 'ok', active: 'info', planned: 'muted' }

function TopNav() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/60 bg-bg/85">
      <nav aria-label="Site" className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex size-7 items-center justify-center rounded-md bg-fg text-bg">
            <FlaskConical className="size-3.5" aria-hidden />
          </span>
          ML Systems Lab
        </Link>
        <div className="ml-auto flex items-center gap-1 text-[13px]">
          <Link to="/papers" className="hidden rounded-md px-2.5 py-1.5 text-fg-muted transition-colors hover:text-fg sm:block">Papers</Link>
          <Link to="/experiments" className="hidden rounded-md px-2.5 py-1.5 text-fg-muted transition-colors hover:text-fg sm:block">Experiments</Link>
          <ThemeToggle />
          <Link to="/dashboard" className={cn(buttonClasses({ variant: 'primary' }), 'ml-1')}>
            Open the lab <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </nav>
    </header>
  )
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-line">
      {/* the wall fades out towards the text so the copy always sits on a calm background */}
      <PaperMarquee className="-z-10 [mask-image:linear-gradient(to_right,transparent_8%,black_55%),linear-gradient(to_bottom,black_75%,transparent)] [mask-composite:intersect] max-lg:opacity-40" />
      <div className="mx-auto flex min-h-[calc(100svh-3.5rem)] max-w-6xl items-center px-5 py-20">
        <div className="max-w-xl">
          <p className="stagger inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[12px] text-fg-muted shadow-panel" style={stagger(0)}>
            <GraduationCap className="size-3.5 text-accent" aria-hidden />
            A study lab · built for learning, not for production
          </p>
          <h1 className="stagger mt-6 text-[clamp(2.4rem,5.5vw,4rem)] leading-[1.04] font-semibold tracking-tight text-balance" style={stagger(1)}>
            Read the paper.
            <br />
            Rebuild the system.
            <br />
            <span className="font-serif font-normal text-accent italic">Measure it honestly.</span>
          </h1>
          <p className="stagger mt-6 max-w-lg text-[15px] leading-relaxed text-fg-muted" style={stagger(2)}>
            A self-study workbench for five landmark ML-systems papers. Each one is reimplemented from scratch at laptop scale,
            run as a tracked experiment against a naive baseline, and every number says where it came from.
          </p>
          <div className="stagger mt-8 flex flex-wrap items-center gap-2" style={stagger(3)}>
            <Link to="/dashboard" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
              Open the lab <ArrowRight className="size-4" aria-hidden />
            </Link>
            <a href="#reading-list" className={buttonClasses({ size: 'lg' })}>
              See the reading list
            </a>
          </div>
          <dl className="stagger mt-10 flex flex-wrap gap-x-8 gap-y-3 text-[12px]" style={stagger(4)}>
            {[
              ['5', 'papers'],
              [String(MILESTONES.length), 'milestones'],
              ['CPU + MPS', 'laptop hardware'],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd>
                  <span className="metric text-[15px] font-semibold text-fg">{value}</span>{' '}
                  <span className="text-fg-muted">{label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

function Method() {
  return (
    <section aria-labelledby="method-title" className="mx-auto max-w-6xl px-5 py-20">
      <p className="font-mono text-[11px] tracking-[0.2em] text-fg-muted uppercase">The method</p>
      <h2 id="method-title" className="mt-2 text-2xl font-semibold tracking-tight">How a paper becomes an experiment</h2>
      <ol className="mt-10 grid gap-4 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="group relative rounded-lg border border-line bg-surface p-6 shadow-panel transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-pop">
            <span className="font-mono text-[11px] text-fg-muted">0{i + 1}</span>
            <step.icon className="mt-4 size-5 text-accent" aria-hidden />
            <h3 className="mt-3 font-semibold">{step.title}</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-fg-muted">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function ReadingList() {
  return (
    <section id="reading-list" aria-labelledby="reading-title" className="scroll-mt-16 border-y border-line bg-surface-raised">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.2em] text-fg-muted uppercase">The syllabus</p>
            <h2 id="reading-title" className="mt-2 text-2xl font-semibold tracking-tight">Five papers, one milestone each</h2>
          </div>
          <Link to="/papers" className="text-[13px] text-fg-muted transition-colors hover:text-fg">
            Open the paper library <ArrowUpRight className="inline size-3.5" aria-hidden />
          </Link>
        </div>
        <ol className="mt-10 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-panel">
          {PaperSheet.papers().map((sheet, i) => {
            const profile = PaperProfile.of(sheet.slug)
            const milestone = profile.milestone
            return (
              <li key={sheet.slug}>
                <Link
                  to={`/papers/${sheet.slug}`}
                  className="group grid gap-x-6 gap-y-2 px-5 py-5 transition-colors hover:bg-surface-hover md:grid-cols-[2.5rem_1fr_auto] md:items-center"
                >
                  <span className="font-mono text-[12px] text-fg-muted">{String(i + 1).padStart(2, '0')}</span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-baseline gap-x-3">
                      <span className="font-serif text-[19px] text-fg">{sheet.shortName}</span>
                      <span className="font-mono text-[11px] text-fg-muted">{sheet.venue}</span>
                    </p>
                    <p className="mt-0.5 text-[13px] text-fg-muted">{sheet.title}</p>
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {profile.tags.map((tag) => (
                        <span key={tag} className="rounded-md bg-surface-hover px-1.5 py-0.5 text-[11px] text-fg-muted">{tag}</span>
                      ))}
                    </p>
                  </div>
                  <span className="flex items-center gap-3 text-[12px] text-fg-muted">
                    {milestone && (
                      <span className="flex items-center gap-1.5">
                        <StatusDot tone={MILESTONE_TONE[milestone.status]} />
                        <span className="font-mono">M{milestone.id}</span>
                        <span className="capitalize">{milestone.status}</span>
                      </span>
                    )}
                    <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

function Evidence() {
  return (
    <section aria-labelledby="evidence-title" className="mx-auto max-w-6xl px-5 py-20">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-fg-muted uppercase">Honest numbers</p>
          <h2 id="evidence-title" className="mt-2 text-2xl font-semibold tracking-tight">Every number says where it came from</h2>
          <p className="mt-4 text-[14px] leading-relaxed text-fg-muted">
            A laptop is not a GPU cluster. Results here are never presented as the papers&rsquo; results: each value carries an evidence
            label, and different labels are never plotted on the same axes.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {EVIDENCE_ORDER.map((evidence) => (
            <li key={evidence} className="rounded-lg border border-line bg-surface p-4">
              <EvidenceBadge evidence={evidence} />
              <p className="mt-2 text-[12px] leading-relaxed text-fg-muted">{EVIDENCE[evidence].description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-4 px-5 py-10 text-[12px] leading-relaxed text-fg-muted md:grid-cols-[1fr_auto]">
        <p className="max-w-2xl">
          <span className="font-medium text-fg">For study purposes only.</span> Independent, simplified reimplementations made to learn
          from the papers. Not affiliated with or endorsed by the papers&rsquo; authors or their institutions; paper titles and ideas
          belong to them. Read the originals for the real results.
        </p>
        <Link to="/dashboard" className="self-start text-fg transition-colors hover:text-accent">
          Open the lab <ArrowRight className="inline size-3.5" aria-hidden />
        </Link>
      </div>
    </footer>
  )
}

export function LandingPage() {
  return (
    <div className="min-h-svh bg-bg text-fg">
      <TopNav />
      <main>
        <Hero />
        <Method />
        <ReadingList />
        <Evidence />
      </main>
      <Footer />
    </div>
  )
}
