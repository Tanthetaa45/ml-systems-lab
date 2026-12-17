/*
 * WHAT THIS FILE IS FOR
 * One runnable module of a paper: name, module key + version, description, supported devices,
 * how many config fields its JSON Schema defines, and a "Run" shortcut to the New experiment form
 * with this module pre-selected.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PaperDetailPage -> GET /api/papers/{slug}/modules -> one PaperModule -> <ModuleCard/>.
 *   Modules appear once the worker syncs its registry to the backend (Milestone 2b).
 *
 * ON THE FRONTEND
 *   A bordered row under "Modules" on a paper page.
 */
import { Play } from 'lucide-react'
import { Link } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import type { PaperModule } from '@/types/api'

function countConfigFields(schema: Record<string, unknown>): number {
  const properties = schema.properties
  return properties && typeof properties === 'object' ? Object.keys(properties).length : 0
}

export function ModuleCard({ module, paperSlug }: { module: PaperModule; paperSlug: string }) {
  const fields = countConfigFields(module.configSchema)
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="text-[13px] font-medium">{module.name}</p>
        <p className="font-mono text-[12px] text-fg-muted">
          {module.moduleKey}@{module.version}
        </p>
        {module.description && <p className="mt-1 text-[13px] text-fg-muted">{module.description}</p>}
        <p className="mt-1.5 text-[12px] text-fg-muted">
          {module.supportedDevices.map((d) => d.toUpperCase()).join(' · ')} · {fields === 1 ? '1 config field' : `${fields} config fields`}
        </p>
      </div>
      <Link to={`/experiments/new?paper=${paperSlug}&module=${module.id}`} className={buttonClasses({ size: 'sm' })}>
        <Play className="size-3.5" aria-hidden /> Run
      </Link>
    </div>
  )
}
