/*
 * WHAT THIS FILE IS FOR
 * The column definitions for the experiments list, plugged into the generic DataTable. Two-line
 * name cell (name + short id), module, status badge, created (relative), duration.
 * Sorting is server-side: clicking a sortable header asks the parent for a new ?sort=.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentsPage -> GET /api/experiments -> Page<ExperimentSummary>.items -> <ExperimentsTable rows />
 *
 * ON THE FRONTEND
 *   The main table on /experiments. Clicking a row opens the experiment; checkboxes pick runs to compare.
 */
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'

import { StatusBadge } from '@/components/common/StatusBadge'
import { type Column, DataTable, type SortState } from '@/components/ui/DataTable'
import type { ExperimentSummary } from '@/types/api'
import { formatDateTime, formatDuration, formatRelative, shortId } from '@/utils/format'

// sortValue is only a marker here ("this column is sortable"); the server does the sorting.
const COLUMNS: Column<ExperimentSummary>[] = [
  {
    key: 'name',
    header: 'Name',
    sortValue: (e) => e.name,
    render: (e) => (
      <div className="min-w-0">
        <Link to={`/experiments/${e.id}`} onClick={(ev) => ev.stopPropagation()} className="block truncate font-medium text-fg hover:underline">
          {e.name}
        </Link>
        <span className="font-mono text-[11px] text-fg-muted">{shortId(e.id)}</span>
      </div>
    ),
  },
  {
    key: 'module',
    header: 'Module',
    className: 'hidden md:table-cell',
    render: (e) => (
      <span className="font-mono text-[12px] text-fg-muted">
        {e.moduleKey}
        <span className="opacity-60">@{e.moduleVersion}</span>
      </span>
    ),
  },
  { key: 'status', header: 'Status', sortValue: (e) => e.status, render: (e) => <StatusBadge status={e.status} /> },
  {
    key: 'createdAt',
    header: 'Created',
    sortValue: (e) => e.createdAt,
    className: 'hidden sm:table-cell',
    render: (e) => (
      <time dateTime={e.createdAt} title={formatDateTime(e.createdAt)} className="text-fg-muted">
        {formatRelative(e.createdAt)}
      </time>
    ),
  },
  { key: 'duration', header: 'Duration', align: 'right', render: (e) => formatDuration(e.durationMs) },
]

/** Sort and selection are optional: the Experiments page controls both, the paper page shows a plain list. */
interface Props {
  rows: readonly ExperimentSummary[]
  sort?: SortState
  onSortChange?: (sort: SortState) => void
  selected?: ReadonlySet<string>
  onToggleSelected?: (id: string) => void
  empty: ReactNode
}

export function ExperimentsTable({ rows, sort, onSortChange, selected, onToggleSelected, empty }: Props) {
  const navigate = useNavigate()
  return (
    <DataTable
      caption="Experiments"
      columns={COLUMNS}
      rows={rows}
      rowKey={(e) => e.id}
      {...(sort ? { sort } : {})}
      {...(onSortChange ? { onSortChange } : {})}
      {...(selected ? { selected } : {})}
      {...(onToggleSelected ? { onToggleSelected } : {})}
      onRowClick={(e) => void navigate(`/experiments/${e.id}`)}
      empty={empty}
    />
  )
}
