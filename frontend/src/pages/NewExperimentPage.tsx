/*
 * WHAT THIS FILE IS FOR
 * /experiments/new: pick a paper, pick one of its modules, then fill in the generated form.
 * ?paper=<slug>&module=<id> pre-selects (the paper page links here), and both choices are kept in
 * the URL so refresh doesn't lose them.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/papers -> paper select; GET /api/papers/{slug}/modules -> module list;
 *   chosen module -> <NewExperimentForm key={module.id} /> -> POST /api/experiments.
 *   Note: diagnostics modules (no paper, e.g. diagnostics.dummy) are not listed by any endpoint
 *   yet; a future GET /api/implementations would let this page offer them too.
 *
 * ON THE FRONTEND
 *   Left: "1 Paper" select and "2 Module" cards. Right: the form for the selected module.
 */
import { useQuery } from '@tanstack/react-query'
import { Boxes } from 'lucide-react'
import { useSearchParams } from 'react-router'

import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { inputClasses, labelClasses } from '@/components/ui/form'
import { Panel } from '@/components/ui/Panel'
import { Skeleton } from '@/components/ui/Skeleton'
import { NewExperimentForm } from '@/features/experiments/NewExperimentForm'
import { paperModulesQueryOptions, papersQueryOptions } from '@/services/api/papers'
import { describeError } from '@/services/http-client'
import { cn } from '@/utils/cn'

export function NewExperimentPage() {
  const [params, setParams] = useSearchParams()
  const papers = useQuery(papersQueryOptions())
  const paperSlug = params.get('paper') ?? papers.data?.[0]?.slug ?? ''
  const modules = useQuery({ ...paperModulesQueryOptions(paperSlug), enabled: paperSlug !== '' })
  const moduleId = params.get('module') ?? modules.data?.[0]?.id
  const module = modules.data?.find((m) => m.id === moduleId)

  return (
    <>
      <PageHeader title="New experiment" description="Choose a module, configure it, and queue it for the worker." />

      <div className="grid items-start gap-4 lg:grid-cols-[18rem_1fr]">
        <Panel title="Module">
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="paper" className={labelClasses}>Paper</label>
              <select
                id="paper"
                value={paperSlug}
                disabled={!papers.data}
                onChange={(e) => setParams({ paper: e.target.value }, { replace: true })}
                className={inputClasses}
              >
                {papers.data?.map((p) => (
                  <option key={p.slug} value={p.slug}>{p.shortName}</option>
                ))}
              </select>
              {papers.error && <p className="text-[12px] text-bad">{describeError(papers.error)}</p>}
            </div>

            <div role="radiogroup" aria-label="Module" className="grid gap-1.5">
              <span className={labelClasses}>Implementation</span>
              {modules.isPending && paperSlug && (
                <div className="grid gap-1.5" aria-hidden>
                  {[0, 1].map((i) => (
                    <div key={i} className="grid gap-1.5 rounded-md border border-line px-3 py-2.5">
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="h-2.5 w-24" />
                    </div>
                  ))}
                </div>
              )}
              {modules.data?.length === 0 && (
                <p className="rounded-md border border-dashed border-line px-3 py-2.5 text-[12px] text-fg-muted">
                  No modules for this paper yet. The worker registers them when its implementation lands.
                </p>
              )}
              {modules.data?.map((m) => {
                const active = m.id === module?.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setParams({ paper: paperSlug, module: m.id }, { replace: true })}
                    className={cn(
                      'rounded-md border px-3 py-2 text-left transition-[background-color,border-color,transform] active:scale-[0.99]',
                      active ? 'border-accent bg-accent/5 shadow-panel' : 'border-line hover:border-line-strong hover:bg-surface-hover',
                    )}
                  >
                    <span className="block text-[13px] font-medium">{m.name}</span>
                    <span className="block font-mono text-[11px] text-fg-muted">{m.moduleKey}@{m.version}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </Panel>

        {module ? (
          <NewExperimentForm key={module.id} module={module} />
        ) : (
          <EmptyState
            icon={Boxes}
            title="Pick a module"
            description="Modules are registered by the Python worker. Papers whose modules haven't been implemented yet have none to choose."
            context={`GET /api/papers/${paperSlug || '{slug}'}/modules`}
          />
        )}
      </div>
    </>
  )
}
