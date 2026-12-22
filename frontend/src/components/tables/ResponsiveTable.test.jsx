import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
})