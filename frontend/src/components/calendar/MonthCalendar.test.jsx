import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import MonthCalendar from './MonthCalendar'

const event = (id, name, start, end, status = 'APPROVED') => ({
  id,
  employee: { id, full_name: name },
  leave_type: { id: 1, name: 'Annual Leave' },
  start_date: start,
  end_date: end,
  total_days: '1.00',
  status,
})

const base = { year: 2027, month: 3, loading: false, onSelectDay: () => {} }

describe('MonthCalendar', () => {
  it('shows holidays and draws leave only on real leave days', () => {
    const data = {
      weekly_off_days: [5, 6],
      holidays: [{ id: 1, name: 'Founders Day', date: '2027-03-02' }],
      events: [event(1, 'Eli Employee', '2027-03-01', '2027-03-03')],
    }
    render(<MonthCalendar {...base} data={data} showEmployee={false} />)
    expect(screen.getByText('Founders Day')).toBeInTheDocument()
    // 1 March and 3 March, but not 2 March (a holiday)
    expect(screen.getAllByText('Annual Leave')).toHaveLength(2)
  })

  it('tells the page which day was clicked', async () => {
    const onSelectDay = vi.fn()
    render(<MonthCalendar {...base} onSelectDay={onSelectDay} data={{ weekly_off_days: [], holidays: [], events: [] }} showEmployee={false} />)
    await userEvent.click(screen.getByText('15'))
    expect(onSelectDay).toHaveBeenCalledWith('2027-03-15')
  })

  it('collapses a crowded day into a "+N more" note', () => {
    const events = ['Ann', 'Ben', 'Cy', 'Dee'].map((name, index) => event(index + 1, name, '2027-03-09', '2027-03-09'))
    render(<MonthCalendar {...base} data={{ weekly_off_days: [], holidays: [], events }} showEmployee />)
    expect(screen.getByText('+1 more')).toBeInTheDocument()
  })
})