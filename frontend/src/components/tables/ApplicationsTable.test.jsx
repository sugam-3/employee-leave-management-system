import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import ApplicationsTable from './ApplicationsTable'

const row = {
  id: 1,
  employee: { full_name: 'Eli Employee', employee_code: 'EMP004', department: 'Information Technology' },
  leave_type: { name: 'Annual Leave' },
  start_date: '2027-03-01',
  end_date: '2027-03-03',
  total_days: '3.00',
  status: 'PENDING',
  created_at: '2027-02-20T10:00:00Z',
}

function renderTable(props = {}) {
  return render(
    <MemoryRouter>
      <ApplicationsTable
        rows={[]}
        loading={false}
        error={null}
        onRetry={() => {}}
        detailPath={(application) => `/applications/${application.id}`}
        {...props}
      />
    </MemoryRouter>,
  )
}

describe('ApplicationsTable', () => {
  it('shows each application with its status and a link to it', () => {
    renderTable({ rows: [row] })
    expect(screen.getByText('Annual Leave')).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByRole('link')).toHaveAttribute('href', '/applications/1')
  })

  it('shows the employee column only when asked to', () => {
    const { unmount } = renderTable({ rows: [row] })
    expect(screen.queryByText('Eli Employee')).not.toBeInTheDocument()
    unmount()
    renderTable({ rows: [row], showEmployee: true })
    expect(screen.getByText('Eli Employee')).toBeInTheDocument()
  })

  it('shows a loading message while the first data arrives', () => {
    renderTable({ loading: true })
    expect(screen.getByText(/loading applications/i)).toBeInTheDocument()
  })

  it('shows the error and lets the person try again', async () => {
    const onRetry = vi.fn()
    renderTable({ error: 'Cannot reach the server.', onRetry })
    expect(screen.getByText('Cannot reach the server.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('shows a friendly message when there is nothing to list', () => {
    renderTable({ emptyMessage: 'You have not applied for leave yet.' })
    expect(screen.getByText('You have not applied for leave yet.')).toBeInTheDocument()
  })
})