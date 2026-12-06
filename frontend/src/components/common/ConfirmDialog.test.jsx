import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ConfirmDialog from './ConfirmDialog'

const props = { title: 'Delete holiday?', message: 'This cannot be undone.', confirmLabel: 'Delete' }

describe('ConfirmDialog', () => {
  it('shows the question when open and nothing when closed', () => {
    const { rerender } = render(<ConfirmDialog open={false} {...props} onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    rerender(<ConfirmDialog open {...props} onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole('dialog', { name: 'Delete holiday?' })).toBeInTheDocument()
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument()
  })

  it('calls onConfirm when the person confirms', async () => {
    const onConfirm = vi.fn()
    render(<ConfirmDialog open {...props} onConfirm={onConfirm} onCancel={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('calls onCancel when the person backs out', async () => {
    const onCancel = vi.fn()
    render(<ConfirmDialog open {...props} onConfirm={() => {}} onCancel={onCancel} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})