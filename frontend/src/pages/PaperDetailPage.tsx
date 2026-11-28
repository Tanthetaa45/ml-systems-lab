/*
 * WHAT THIS FILE IS FOR
 * One paper (/papers/:slug): a hero in the paper's colour with venue/year, title and authors, a
 * "Read paper" link, the summary, where our research notes live, and the paper's runnable modules.
 * Handles loading (skeleton), unknown slugs (404 from the backend) and backend-down errors.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   useParams() -> slug -> GET /api/papers/{slug} and GET /api/papers/{slug}/modules (in parallel)
 */
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Boxes, ExternalLink, FileSearch, FileText, ServerCrash, Users } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { GlassCard } from '@/components/common/GlassCard'
import { Reveal } from '@/components/common/Reveal'
import { accentFor } from '@/features/papers/accent'
import { ModuleCard } from '@/features/papers/ModuleCard'
import { paperModulesQueryOptions, paperQueryOptions } from '@/services/api/papers'
import { ApiError } from '@/services/http-client'
import { cn } from '@/utils/cn'

export function PaperDetailPage() {
  const { slug = '' } = useParams()
  const paper = useQuery(paperQueryOptions(slug))
  const modules = useQuery(paperModulesQueryOptions(slug))
  const accent = accentFor(slug)

  const backLink = (
    <Link to="/papers" className={cn(buttonClasses({ variant: 'ghost', size: 'sm' }), '-ml-3 mb-6')}>
      <ArrowLeft className="size-4" aria-hidden />
      All papers
    </Link>
  )

  if (paper.isError) {
    const notFound = paper.error instanceof ApiError && paper.error.status === 404
    return (
      <>
        {backLink}
        <GlassCard spotlight={false}>
          <EmptyState
            icon={notFound ? FileSearch : ServerCrash}
            tone={notFound ? 'default' : 'danger'}
            title={notFound ? 'Paper not found' : 'Couldn’t load this paper'}
            description={notFound ? `There is no paper with the slug “${slug}” in the catalog.` : 'The backend didn’t answer. Is it running?'}
          >
            <Link to="/papers" className={buttonClasses({ variant: 'primary' })}>
              Browse the library
            </Link>
          </EmptyState>
        </GlassCard>
      </>
    )
  }

  if (paper.isPending) {
    return (
      <>
        {backLink}
        <div className="glass rounded-3xl p-8" aria-busy="true">
          <div className="skeleton h-6 w-28 rounded-full" />
          <div className="skeleton mt-6 h-10 w-1/2 rounded-lg" />
          <div className="skeleton mt-4 h-5 w-5/6 rounded-md" />
          <div className="skeleton mt-8 h-4 w-2/3 rounded-md" />
        </div>
      </>
    )
  }

  const data = paper.data
  return (
    <>
      {backLink}

      {/* Hero */}
      <Reveal>
        <GlassCard className="rounded-3xl p-8 sm:p-10">
          <div aria-hidden className={cn('absolute -top-24 -right-16 size-80 rounded-full blur-3xl', accent.glow)} />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={cn(
                  'flex size-12 items-center justify-center rounded-2xl bg-linear-to-br text-lg font-bold text-white shadow-lg',
                  accent.gradient,
                )}
                aria-hidden
              >
                {data.shortName.slice(0, 2)}
              </span>
              <span className="rounded-full border border-zinc-900/10 px-3 py-1 font-mono text-xs dark:border-white/10">
                {data.venue} · {data.year}
              </span>
            </div>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight sm:text-5xl">{data.shortName}</h1>
            <p className="mt-3 max-w-3xl text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">{data.title}</p>

            <div className="mt-6 flex items-start gap-2 text-sm text-zinc-600 dark:text-zinc-400">
              <Users className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>{data.authors.join(', ')}</p>
            </div>

            {data.url && (
              <div className="mt-8">
                <a href={data.url} target="_blank" rel="noreferrer" className={buttonClasses({ variant: 'primary' })}>
                  Read the paper
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              </div>
            )}
          </div>
        </GlassCard>
      </Reveal>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Reveal delay={80} className="h-full">
          <GlassCard className="h-full p-6">
            <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase">Summary</h2>
            <p className="mt-3 leading-relaxed text-zinc-700 dark:text-zinc-300">{data.summary}</p>
          </GlassCard>
        </Reveal>
        <Reveal delay={140} className="h-full">
          <GlassCard className="h-full p-6">
            <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase">Our research notes</h2>
            <div className="mt-3 flex items-start gap-3">
              <FileText className={cn('mt-0.5 size-5 shrink-0', accent.text)} aria-hidden />
              <div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Problem, contribution, what we build, and how we measure it, in the repository at:
                </p>
                <code className="mt-2 inline-block rounded-lg bg-zinc-900/5 px-2 py-1 font-mono text-xs dark:bg-white/5">
                  {data.docPath ?? 'not written yet'}
                </code>
              </div>
            </div>
          </GlassCard>
        </Reveal>
      </div>

      {/* Modules */}
      <section className="mt-14">
        <Reveal className="mb-5 flex items-end justify-between">
          <div>
            <div className="text-xs font-semibold tracking-wider text-violet-600 uppercase dark:text-violet-400">Implementation</div>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight">Runnable modules</h2>
          </div>
        </Reveal>
        {modules.isPending && <div className="glass skeleton h-32 rounded-2xl" aria-hidden />}
        {modules.data && modules.data.length === 0 && (
          <GlassCard spotlight={false}>
            <EmptyState
              icon={Boxes}
              title="No modules synced yet"
              description={`${data.shortName}’s modules appear here once the Python worker registers them with the backend (Milestone 2b), each with its config schema and supported devices.`}
            />
          </GlassCard>
        )}
        {modules.data && modules.data.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {modules.data.map((module, index) => (
              <Reveal key={module.id} delay={index * 70}>
                <ModuleCard module={module} />
              </Reveal>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
