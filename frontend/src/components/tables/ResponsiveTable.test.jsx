import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ResponsiveTable, TableCell, TableRow, TableStateRow } from './ResponsiveTable'

const columns = [{ label: 'Name' }, { label: 'Code' }]

describe('ResponsiveTable', () => {
  it('shows column headers and labels each cell with its column', () => {
    render(
      <ResponsiveTable columns={columns}>
        <TableRow>
          <TableCell label="Name">Mira Manager</TableCell>
          <TableCell label="Code">EMP-002</TableCell>
        </TableRow>
      </ResponsiveTable>,
    )
    expect(screen.getByRole('columnheader', { name: 'Name' })).toBeInTheDocument()
    expect(screen.getByText('Mira Manager')).toHaveAttribute('data-label', 'Name')
    expect(screen.getByText('EMP-002')).toHaveAttribute('data-label', 'Code')
  })

  it('lets a state message span every column', () => {
    render(
      <ResponsiveTable columns={columns}>
        <TableStateRow colSpan={2}>Nothing here</TableStateRow>
      </ResponsiveTable>,
    )
    expect(screen.getByText('Nothing here').closest('td')).toHaveAttribute('colspan', '2')
  })

  it('makes a sortable header a button that reports its field and announces the direction', async () => {
    const onSort = vi.fn()
    render(
      <ResponsiveTable
        columns={[{ label: 'Name', field: 'full_name' }, { label: 'Code' }]}
        ordering="-full_name"
        onSort={onSort}
      >
        <TableRow>
          <TableCell label="Name">Mira Manager</TableCell>
        </TableRow>
      </ResponsiveTable>,
    )
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'descending')
    await userEvent.click(screen.getByRole('button', { name: 'Name' }))
    expect(onSort).toHaveBeenCalledWith('full_name')
  })
})