/*
 * WHAT THIS FILE IS FOR
 * One paper's page, in four tabs:
 *   Overview    summary, bibliographic facts and the study plan (baseline, what we measure)
 *   Modules     runnable implementations registered by the worker (real data)
 *   Experiments runs of this paper's modules (real data, filtered by paperSlug)
 *   Benchmarks  baseline-vs-optimized view with ablations: SAMPLE data until real runs exist
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   /papers/:slug(?tab=) -> GET /api/papers/{slug}, /api/papers/{slug}/modules,
 *   /api/experiments?paperSlug= ; PaperProfile.of(slug) for tags, milestone and study.
 *
 * ON THE FRONTEND
 *   Header with venue, tags and hardware; tab strip with counts; each tab with its own layout.
 */
import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  Boxes,
  ExternalLink,
  FileSearch,
  FlaskConical,
  Microscope,
  Plus,
  ServerCrash,
  Target,
} from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { DeviceBadge } from '@/components/common/DeviceBadge'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { type DotTone, StatusDot } from '@/components/common/StatusDot'
import { KeyValueList } from '@/components/ui/KeyValueList'
import { Panel } from '@/components/ui/Panel'
import { KeyValueSkeleton, PageHeaderSkeleton, Skeleton, TableSkeleton } from '@/components/ui/Skeleton'
import { TabPanel, Tabs } from '@/components/ui/Tabs'
import { BenchmarkPreview } from '@/features/benchmarks/BenchmarkPreview'
import { ExperimentsTable } from '@/features/experiments/ExperimentsTable'
import { ModuleCard } from '@/features/papers/ModuleCard'
import { PaperProfile, type Study } from '@/features/papers/PaperProfile'
import type { MilestoneStatus } from '@/features/roadmap/milestones'
import { experimentListQueryOptions } from '@/services/api/experiments'
import { paperModulesQueryOptions, paperQueryOptions } from '@/services/api/papers'
import { ApiError } from '@/services/http-client'
import type { ExperimentSummary, PaperDetail, PaperModule, Page } from '@/types/api'
import { stagger } from '@/utils/motion'

const TABS = ['overview', 'modules', 'experiments', 'benchmarks'] as const
type TabKey = (typeof TABS)[number]

const MILESTONE_TONE: Record<MilestoneStatus, DotTone> = { done: 'ok', active: 'info', planned: 'muted' }

export function PaperDetailPage() {
  const { slug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab: TabKey = TABS.find((t) => t === params.get('tab')) ?? 'overview'
  const paper = useQuery(paperQueryOptions(slug))
  const modules = useQuery(paperModulesQueryOptions(slug))
  const experiments = useQuery(experimentListQueryOptions({ page: 0, size: 10, paperSlug: slug }))
  const profile = PaperProfile.of(slug)

  if (paper.isError) {
    const notFound = paper.error instanceof ApiError && paper.error.status === 404
    return (
      <EmptyState
        icon={notFound ? FileSearch : ServerCrash}
        tone={notFound ? 'default' : 'danger'}
        title={notFound ? 'Paper not found' : 'Couldn’t load this paper'}
        description={notFound ? 'This slug is not in the catalog. Papers are seeded by the V2 migration.' : 'The backend didn’t answer. Is it running?'}
        context={`GET /api/papers/${slug}`}
      >
        <Link to="/papers" className={buttonClasses({ size: 'sm' })}>All papers</Link>
      </EmptyState>
    )
  }
  if (paper.isPending) return <PaperDetailSkeleton />

  const data = paper.data
  const milestone = profile.milestone
  return (
    <>
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2">
            <Link to="/papers" className="hover:text-fg">Papers</Link>
            <span aria-hidden>/</span>
            <span className="font-mono">{data.venue} {data.year}</span>
          </span>
        }
        title={data.shortName}
        description={
          <span className="grid gap-2">
            <span>{data.title}</span>
            {(profile.tags.length > 0 || profile.devices.length > 0) && (
              <span className="flex flex-wrap items-center gap-1.5">
                {profile.tags.map((tag) => (
                  <span key={tag} className="rounded-md bg-surface-hover px-1.5 py-0.5 text-[11px]">{tag}</span>
                ))}
                {profile.devices.map((d) => <DeviceBadge key={d} device={d} />)}
              </span>
            )}
          </span>
        }
        actions={
          <>
            {data.url && (
              <a href={data.url} target="_blank" rel="noreferrer" className={buttonClasses()}>
                Read the paper <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
            <Link to={`/experiments/new?paper=${data.slug}`} className={buttonClasses({ variant: 'primary' })}>
              <Plus className="size-3.5" aria-hidden /> New experiment
            </Link>
          </>
        }
      />

      <Tabs<TabKey>
        idPrefix="paper"
        label="Paper sections"
        value={tab}
        onChange={(next) => setParams(next === 'overview' ? {} : { tab: next }, { replace: true })}
        tabs={[
          { key: 'overview', label: 'Overview', icon: Microscope },
          { key: 'modules', label: 'Modules', icon: Boxes, ...(modules.data ? { count: modules.data.length } : {}) },
          { key: 'experiments', label: 'Experiments', icon: FlaskConical, ...(experiments.data ? { count: experiments.data.totalItems } : {}) },
          { key: 'benchmarks', label: 'Benchmarks', icon: BarChart3 },
        ]}
      />

      <TabPanel idPrefix="paper" value={tab}>
        {tab === 'overview' && <OverviewTab paper={data} study={profile.study} milestoneTitle={milestone ? `M${milestone.id} · ${milestone.title}` : undefined} milestoneTone={milestone ? MILESTONE_TONE[milestone.status] : undefined} />}
        {tab === 'modules' && <ModulesTab paper={data} modules={modules} />}
        {tab === 'experiments' && <ExperimentsTab paper={data} experiments={experiments} />}
        {tab === 'benchmarks' &&
          (profile.study ? (
            <BenchmarkPreview slug={data.slug} study={profile.study} milestoneLabel={milestone ? `Milestone ${milestone.id}` : 'its milestone'} />
          ) : (
            <EmptyState icon={BarChart3} title="No study defined" description="This paper has no benchmark study in PaperProfile yet." context={`PaperProfile.of('${data.slug}').study = null`} />
          ))}
      </TabPanel>
    </>
  )
}

// ------------------------------------------------------------------ tabs

function OverviewTab({ paper, study, milestoneTitle, milestoneTone }: { paper: PaperDetail; study: Study | null; milestoneTitle: string | undefined; milestoneTone: DotTone | undefined }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <div className="grid content-start gap-4">
        <Panel title="Summary">
          <p className="text-[13px] leading-relaxed text-fg">{paper.summary}</p>
        </Panel>
        {study && (
          <Panel title={<span className="flex items-center gap-1.5"><Target className="size-3.5 text-fg-muted" aria-hidden />What we measure</span>} description="The study design every module of this paper reports against" padded={false}>
            <div className="grid gap-px border-b border-line bg-line sm:grid-cols-2">
              <div className="bg-surface px-4 py-3">
                <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-fg-muted uppercase"><span className="h-0 w-3 border-t-2 border-dashed border-baseline" />Baseline</p>
                <p className="mt-1 text-[13px] font-medium">{study.baseline}</p>
              </div>
              <div className="bg-surface px-4 py-3">
                <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-fg-muted uppercase"><span className="h-0.5 w-3 rounded bg-optimized" />Optimized</p>
                <p className="mt-1 text-[13px] font-medium">{study.optimized}</p>
              </div>
            </div>
            <ul className="divide-y divide-line">
              {study.metrics.map((m, i) => (
                <li key={m.key} className="stagger grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-2.5" style={stagger(i)}>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium">{m.label}</p>
                    <p className="text-[12px] text-fg-muted">{m.question}</p>
                  </div>
                  <span className="flex items-center gap-1.5">
                    <code className="rounded bg-surface-hover px-1.5 font-mono text-[11px] text-fg-muted">{m.unit}</code>
                    <span className={m.direction === 'lower' ? 'text-[11px] text-ok' : 'text-[11px] text-info'}>{m.direction === 'lower' ? '↓ lower is better' : '↑ higher is better'}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="border-t border-line px-4 py-2 font-mono text-[11px] text-fg-muted">
              sweep: {study.x.label.toLowerCase()} ∈ {'{'}{study.x.values.join(', ')}{'}'} {study.x.unit} · ablations: {study.ablations.map((a) => a.label).join(', ')}
            </p>
          </Panel>
        )}
      </div>
      <div className="grid content-start gap-4">
        <Panel title="Details">
          <KeyValueList
            items={[
              { label: 'Venue', value: `${paper.venue} ${paper.year}` },
              { label: 'Authors', value: paper.authors.join(', ') },
              ...(milestoneTitle && milestoneTone ? [{ label: 'Milestone', value: <span className="flex items-center gap-1.5"><StatusDot tone={milestoneTone} />{milestoneTitle}</span> }] : []),
              { label: 'Notes', value: paper.docPath ?? 'not written yet', mono: true },
              { label: 'Slug', value: paper.slug, mono: true },
            ]}
          />
        </Panel>
      </div>
    </div>
  )
}

function ModulesTab({ paper, modules }: { paper: PaperDetail; modules: UseQueryResult<PaperModule[]> }) {
  return (
    <Panel title="Modules" description="Implementations registered by the Python worker" padded={false}>
      {modules.isPending && (
        <div className="divide-y divide-line" aria-hidden>
          {[0, 1].map((i) => (
            <div key={i} className="flex items-start justify-between gap-3 px-4 py-3.5">
              <div className="grid gap-2">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-3 w-56" />
                <div className="flex gap-1.5"><Skeleton className="h-5 w-12 rounded-md" /><Skeleton className="h-5 w-20 rounded-md" /></div>
              </div>
              <Skeleton className="h-7 w-16 rounded-md" />
            </div>
          ))}
        </div>
      )}
      {modules.data?.length === 0 && (
        <EmptyState
          icon={Boxes}
          title="No modules registered yet"
          description={`${paper.shortName}’s implementations appear here once the worker advertises them and the backend’s catalog sync (every 60 s) picks them up.`}
          context={`GET /api/papers/${paper.slug}/modules → []`}
          className="m-4"
        />
      )}
      {modules.data && modules.data.length > 0 && (
        <div className="divide-y divide-line">
          {modules.data.map((module, i) => (
            <div key={module.id} className="stagger" style={stagger(i)}>
              <ModuleCard module={module} paperSlug={paper.slug} />
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}

function ExperimentsTab({ paper, experiments }: { paper: PaperDetail; experiments: UseQueryResult<Page<ExperimentSummary>> }) {
  return (
    <Panel
      title="Experiments"
      description={`Runs of ${paper.shortName}’s modules, newest first`}
      padded={false}
      actions={
        experiments.data && experiments.data.totalItems > 0 ? (
          <Link to={`/experiments`} className="text-[12px] text-fg-muted hover:text-fg">All experiments</Link>
        ) : undefined
      }
    >
      {experiments.isPending && (
        <TableSkeleton columns={[{ width: 'w-4' }, { width: 'w-40' }, { width: 'w-32' }, { width: 'w-20' }, { width: 'w-20' }, { width: 'w-12', align: 'right' }]} rows={3} label="Loading experiments" />
      )}
      {experiments.data && (
          <ExperimentsTable
            rows={experiments.data.items}
            empty={
              <EmptyState
                icon={FlaskConical}
                title="No runs for this paper yet"
                description="Pick one of its modules, choose a config and hardware, and the run will show up here with its metrics."
                context={`GET /api/experiments?paperSlug=${paper.slug} → 0 items`}
                className="m-4"
              >
                <Link to={`/experiments/new?paper=${paper.slug}`} className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                  <Plus className="size-3.5" aria-hidden /> New experiment
                </Link>
              </EmptyState>
            }
          />
      )}
    </Panel>
  )
}

function PaperDetailSkeleton() {
  return (
    <div role="status" aria-label="Loading paper">
      <PageHeaderSkeleton actions={2} />
      <div className="flex h-10 items-center gap-5 border-b border-line" aria-hidden>
        {['w-20', 'w-20', 'w-24', 'w-24'].map((w, i) => <Skeleton key={i} className={`h-3 ${w}`} />)}
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Summary">
          <div className="grid gap-2" aria-hidden>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </Panel>
        <Panel title="Details"><KeyValueSkeleton rows={4} /></Panel>
      </div>
    </div>
  )
}
