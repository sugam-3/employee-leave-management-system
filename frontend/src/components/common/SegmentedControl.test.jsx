import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SegmentedControl from './SegmentedControl'

const options = [
  { value: false, label: 'All' },
  { value: true, label: 'Unread' },
]

describe('SegmentedControl', () => {
  it('marks the current choice', () => {
    render(<SegmentedControl label="Show" options={options} value={false} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Unread' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('reports the value of the option that was clicked', async () => {
    const onChange = vi.fn()
    render(<SegmentedControl label="Show" options={options} value={false} onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Unread' }))
    expect(onChange).toHaveBeenCalledWith(true)
  })
})