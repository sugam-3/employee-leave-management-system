import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorBlock, LoadingBlock } from './QueryStates'

describe('QueryStates', () => {
  it('shows what is loading', () => {
    render(<LoadingBlock label="Loading balances..." />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading balances...')
  })

  it('shows an error and offers a retry only when it can retry', async () => {
    const onRetry = vi.fn()
    const { rerender } = render(<ErrorBlock message="Cannot reach the server." onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Cannot reach the server.')
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)

    rerender(<ErrorBlock message="Cannot reach the server." />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})