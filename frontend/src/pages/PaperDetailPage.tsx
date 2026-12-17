/*
 * WHAT THIS FILE IS FOR
 * One paper (/papers/:slug): title, authors, venue, link, our summary, where the research notes
 * live in the repo, and the paper's runnable modules (each with a "Run" shortcut).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/papers/{slug} and GET /api/papers/{slug}/modules (PaperController), fetched in parallel.
 *   404 -> "Paper not found".
 *
 * ON THE FRONTEND
 *   Header (short name, title, Read the paper), then Summary | Details side by side, then Modules.
 */
import { useQuery } from '@tanstack/react-query'
import { Boxes, ExternalLink, FileSearch, ServerCrash } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { KeyValueList } from '@/components/ui/KeyValueList'
import { Panel } from '@/components/ui/Panel'
import { ModuleCard } from '@/features/papers/ModuleCard'
import { paperModulesQueryOptions, paperQueryOptions } from '@/services/api/papers'
import { ApiError } from '@/services/http-client'

export function PaperDetailPage() {
  const { slug = '' } = useParams()
  const paper = useQuery(paperQueryOptions(slug))
  const modules = useQuery(paperModulesQueryOptions(slug))

  if (paper.isError) {
    const notFound = paper.error instanceof ApiError && paper.error.status === 404
    return (
      <EmptyState
        icon={notFound ? FileSearch : ServerCrash}
        tone={notFound ? 'default' : 'danger'}
        title={notFound ? 'Paper not found' : 'Couldn’t load this paper'}
        description={notFound ? `There is no paper with the slug “${slug}”.` : 'The backend didn’t answer. Is it running?'}
      >
        <Link to="/papers" className={buttonClasses({ size: 'sm' })}>All papers</Link>
      </EmptyState>
    )
  }
  if (paper.isPending) return <p className="text-[13px] text-fg-muted">Loading paper…</p>

  const data = paper.data
  return (
    <>
      <PageHeader
        eyebrow={<Link to="/papers" className="hover:text-fg">Papers</Link>}
        title={data.shortName}
        description={data.title}
        actions={
          data.url && (
            <a href={data.url} target="_blank" rel="noreferrer" className={buttonClasses()}>
              Read the paper <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Summary">
          <p className="text-[13px] leading-relaxed text-fg">{data.summary}</p>
        </Panel>
        <Panel title="Details">
          <KeyValueList
            items={[
              { label: 'Venue', value: `${data.venue} ${data.year}` },
              { label: 'Authors', value: data.authors.join(', ') },
              { label: 'Notes', value: data.docPath ?? 'not written yet', mono: true },
              { label: 'Slug', value: data.slug, mono: true },
            ]}
          />
        </Panel>
      </div>

      <Panel title="Modules" description="Implementations registered by the Python worker" padded={false} className="mt-4">
        {modules.isPending && <p className="p-4 text-[13px] text-fg-muted">Loading…</p>}
        {modules.data?.length === 0 && (
          <EmptyState
            icon={Boxes}
            title="No modules yet"
            description={`${data.shortName}’s modules appear here once the worker registers them, each with its config schema and devices.`}
            className="m-4"
          />
        )}
        {modules.data && modules.data.length > 0 && (
          <div className="divide-y divide-line">
            {modules.data.map((module) => (
              <ModuleCard key={module.id} module={module} paperSlug={data.slug} />
            ))}
          </div>
        )}
      </Panel>
    </>
  )
}
