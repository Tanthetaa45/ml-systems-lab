/*
 * WHAT THIS FILE IS FOR
 * Checks the generic table: local sorting (first click descending, second ascending, nulls last),
 * controlled sorting (asks the parent instead of sorting), selection checkboxes, and the empty slot.
 */
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { type Column, DataTable } from './DataTable'

interface Row {
  id: string
  score: number | null
}

const ROWS: Row[] = [
  { id: 'a', score: 2 },
  { id: 'b', score: null },
  { id: 'c', score: 9 },
]
const COLUMNS: Column<Row>[] = [
  { key: 'id', header: 'Id', render: (r) => r.id },
  { key: 'score', header: 'Score', render: (r) => r.score ?? '—', sortValue: (r) => r.score },
]

const bodyIds = () =>
  within(screen.getAllByRole('rowgroup')[1] as HTMLElement)
    .getAllByRole('row')
    .map((row) => row.firstChild?.textContent)

describe('DataTable', () => {
  it('sorts locally: descending first, then ascending, nulls always last', () => {
    render(<DataTable caption="t" columns={COLUMNS} rows={ROWS} rowKey={(r) => r.id} />)
    fireEvent.click(screen.getByRole('button', { name: /score/i }))
    expect(bodyIds()).toEqual(['c', 'a', 'b'])
    fireEvent.click(screen.getByRole('button', { name: /score/i }))
    expect(bodyIds()).toEqual(['a', 'c', 'b'])
  })

  it('in controlled mode reports the new sort instead of reordering', () => {
    const onSortChange = vi.fn()
    render(<DataTable caption="t" columns={COLUMNS} rows={ROWS} rowKey={(r) => r.id} sort={null} onSortChange={onSortChange} />)
    fireEvent.click(screen.getByRole('button', { name: /score/i }))
    expect(onSortChange).toHaveBeenCalledWith({ key: 'score', direction: 'desc' })
    expect(bodyIds()).toEqual(['a', 'b', 'c'])
  })

  it('toggles selection and shows the empty slot', () => {
    const onToggle = vi.fn()
    const { rerender } = render(
      <DataTable caption="t" columns={COLUMNS} rows={ROWS} rowKey={(r) => r.id} selected={new Set(['a'])} onToggleSelected={onToggle} />,
    )
    expect(screen.getByRole('checkbox', { name: 'Select row a' })).toBeChecked()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select row c' }))
    expect(onToggle).toHaveBeenCalledWith('c')

    rerender(<DataTable caption="t" columns={COLUMNS} rows={[]} rowKey={(r) => r.id} empty={<p>Nothing here</p>} />)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })
})
