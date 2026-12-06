import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Pagination from './Pagination'

describe('Pagination', () => {
  it('shows which rows are on screen and the page number', () => {
    render(<Pagination page={1} pageSize={10} count={25} onPageChange={() => {}} />)
    expect(screen.getByText('Showing 1-10 of 25')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
  })

  it('cannot go back from the first page, and goes forward when asked', async () => {
    const onPageChange = vi.fn()
    render(<Pagination page={1} pageSize={10} count={25} onPageChange={onPageChange} />)
    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it('cannot go forward from the last page', () => {
    render(<Pagination page={3} pageSize={10} count={25} onPageChange={() => {}} />)
    expect(screen.getByText('Showing 21-25 of 25')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled()
  })
})