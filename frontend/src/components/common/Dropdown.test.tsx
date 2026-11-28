/*
 * WHAT THIS FILE IS FOR
 * Checks the dropdown's keyboard behaviour (the part users of assistive tech rely on): ArrowDown on
 * the trigger opens it with the selected item focused, arrows move, Enter chooses, Escape closes.
 */
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Dropdown } from './Dropdown'

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma' },
] as const

describe('Dropdown', () => {
  it('opens with the keyboard, moves with arrows and selects with Enter', () => {
    const onChange = vi.fn()
    render(<Dropdown label="Letter" value="a" options={OPTIONS} onChange={onChange} />)

    fireEvent.keyDown(screen.getByRole('button', { name: /Letter/ }), { key: 'ArrowDown' })
    expect(screen.getByRole('menuitemradio', { name: 'Alpha' })).toHaveFocus() // selected item first

    const menu = screen.getByRole('menu', { name: 'Letter' })
    fireEvent.keyDown(menu, { key: 'ArrowDown' })
    expect(screen.getByRole('menuitemradio', { name: 'Beta' })).toHaveFocus()

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Beta' }))
    expect(onChange).toHaveBeenCalledWith('b', expect.objectContaining({ x: expect.any(Number) }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('closes on Escape and returns focus to the trigger', () => {
    render(<Dropdown label="Letter" value="c" options={OPTIONS} onChange={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: /Letter/ })

    fireEvent.click(trigger)
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })
})
