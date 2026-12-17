/*
 * WHAT THIS FILE IS FOR
 * A generic, dense table: you describe the columns once (header, how to render a cell, how to sort
 * it) and hand it rows of any type T. Sorting is either local (the table sorts the rows itself) or
 * controlled (the parent owns the sort and asks the server, as the Experiments page does).
 * Optional row selection (checkboxes) and row links.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentsTable / ComparePage -> <DataTable columns rows rowKey ... />
 *
 * ON THE FRONTEND
 *   The 21st.dev "Data Table 04" look: quiet header row with sort arrows, 1px row dividers,
 *   right-aligned tabular numbers, hover highlight, two-line name cells supplied by the columns.
 */
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'

import { cn } from '@/utils/cn'

export type SortDirection = 'asc' | 'desc'

export interface SortState {
  key: string
  direction: SortDirection
}

/** One column: how to draw it and, if sortable, which value to compare. */
export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  sortValue?: (row: T) => string | number | null // omit = not sortable
  align?: 'left' | 'right'
  className?: string // width / visibility helpers, e.g. "hidden md:table-cell"
}

interface DataTableProps<T> {
  columns: readonly Column<T>[]
  rows: readonly T[]
  rowKey: (row: T) => string
  sort?: SortState | null // controlled sort (parent re-fetches); omit for local sorting
  onSortChange?: (sort: SortState) => void
  selected?: ReadonlySet<string> // controlled selection; omit to hide checkboxes
  onToggleSelected?: (key: string) => void
  onRowClick?: (row: T) => void
  empty?: ReactNode // shown in place of the body when there are no rows
  caption: string // accessible description of the table
}

/** Compares two sort values; nulls always sink to the bottom, whatever the direction. */
function compare(a: string | number | null, b: string | number | null, direction: SortDirection): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  const order = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))
  return direction === 'asc' ? order : -order
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  sort: controlledSort,
  onSortChange,
  selected,
  onToggleSelected,
  onRowClick,
  empty,
  caption,
}: DataTableProps<T>) {
  const [localSort, setLocalSort] = useState<SortState | null>(null)
  const isControlled = controlledSort !== undefined
  const sort = isControlled ? controlledSort : localSort

  // Local mode sorts a copy; controlled mode trusts the order the server returned.
  const visibleRows = useMemo(() => {
    if (isControlled || !sort) return rows
    const column = columns.find((c) => c.key === sort.key)
    const sortValue = column?.sortValue
    if (!sortValue) return rows
    return [...rows].sort((a, b) => compare(sortValue(a), sortValue(b), sort.direction))
  }, [rows, columns, sort, isControlled])

  const toggleSort = (key: string) => {
    // First click sorts descending (newest / largest first), the second flips it.
    const next: SortState = sort?.key === key && sort.direction === 'desc' ? { key, direction: 'asc' } : { key, direction: 'desc' }
    if (isControlled) onSortChange?.(next)
    else setLocalSort(next)
  }

  const selectable = selected !== undefined && onToggleSelected !== undefined

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-left text-[12px] text-fg-muted">
            {selectable && <th scope="col" className="w-10 px-3 py-2" aria-label="Select" />}
            {columns.map((column) => {
              const sortable = column.sortValue !== undefined
              const active = sort?.key === column.key
              const Icon = !active ? ArrowUpDown : sort.direction === 'asc' ? ArrowUp : ArrowDown
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={cn('px-3 py-2 font-medium whitespace-nowrap', column.align === 'right' && 'text-right', column.className)}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className={cn('inline-flex items-center gap-1 hover:text-fg', active && 'text-fg')}
                    >
                      {column.header}
                      <Icon className={cn('size-3', !active && 'opacity-40')} aria-hidden />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {visibleRows.map((row) => {
            const key = rowKey(row)
            return (
              <tr
                key={key}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'border-b border-line last:border-b-0 transition-colors hover:bg-surface-hover',
                  onRowClick && 'cursor-pointer',
                )}
              >
                {selectable && (
                  <td className="px-3 py-2" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected.has(key)}
                      onChange={() => onToggleSelected(key)}
                      aria-label={`Select row ${key}`}
                      className="size-3.5 accent-current"
                    />
                  </td>
                )}
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn('px-3 py-2 align-middle', column.align === 'right' && 'text-right tabular-nums', column.className)}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
      {visibleRows.length === 0 && empty}
    </div>
  )
}
