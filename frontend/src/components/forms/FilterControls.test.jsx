import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FilterDate, FilterSelect, SearchInput } from './FilterControls'

describe('FilterControls', () => {
  it('reports the chosen value of a select', async () => {
    const onChange = vi.fn()
    render(
      <FilterSelect label="Filter by status" value="" onChange={onChange}>
        <option value="">All</option>
        <option value="PENDING">Pending</option>
      </FilterSelect>,
    )
    await userEvent.selectOptions(screen.getByLabelText('Filter by status'), 'PENDING')
    expect(onChange).toHaveBeenCalledWith('PENDING')
  })

  it('shows a labelled date field with its value', () => {
    render(<FilterDate label="From" value="2027-03-01" onChange={() => {}} />)
    expect(screen.getByLabelText('From')).toHaveValue('2027-03-01')
  })

  it('reports what is typed into the search box', async () => {
    const onChange = vi.fn()
    render(<SearchInput value="" onChange={onChange} placeholder="Search your team..." />)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search your team...' }), 'a')
    expect(onChange).toHaveBeenCalledWith('a')
  })
})