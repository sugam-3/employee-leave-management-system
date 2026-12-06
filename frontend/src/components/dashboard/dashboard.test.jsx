import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import OnLeaveList from './OnLeaveList'
import StatCard from './StatCard'

const Icon = () => <svg data-testid="icon" />

describe('StatCard', () => {
  it('shows a label, a value and a hint', () => {
    render(<StatCard icon={Icon} label="Pending requests" value={4} hint="waiting for you" />)
    expect(screen.getByText('Pending requests')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('waiting for you')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('becomes a link when it has a destination', () => {
    render(
      <MemoryRouter>
        <StatCard icon={Icon} label="Pending requests" value={4} to="/manager/pending-approvals" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link')).toHaveAttribute('href', '/manager/pending-approvals')
  })
})

describe('OnLeaveList', () => {
  it('says so when nobody is on leave', () => {
    render(<OnLeaveList items={[]} count={0} />)
    expect(screen.getByText('Nobody is on approved leave today.')).toBeInTheDocument()
  })

  it('lists people and how many more are not shown', () => {
    const items = [
      { employee: 'Eli Employee', department: 'IT', leave_type: 'Annual Leave', start_date: '2027-03-01', end_date: '2027-03-03' },
    ]
    render(<OnLeaveList items={items} count={3} />)
    expect(screen.getByText('Eli Employee')).toBeInTheDocument()
    expect(screen.getByText('and 2 more')).toBeInTheDocument()
  })
})