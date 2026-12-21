import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import DateRangeField from './DateRangeField'

describe('DateRangeField', () => {
  it('invites the person to pick dates', () => {
    render(<DateRangeField label="Dates" start="" end="" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /select dates/i })).toBeInTheDocument()
  })

  it('shows the chosen range', () => {
    render(<DateRangeField label="Dates" start="2027-03-01" end="2027-03-03" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /2027.*2027/ })).toBeInTheDocument()
  })

  it('opens a calendar and closes it with Escape', async () => {
    render(<DateRangeField label="Dates" start="" end="" onChange={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: /select dates/i }))
    expect(screen.getByRole('dialog', { name: /choose dates/i })).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})