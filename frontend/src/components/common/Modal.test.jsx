import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import Modal from './Modal'

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Open it</button>
      <Modal open={open} title="Edit thing" onClose={() => setOpen(false)}>
        <input aria-label="Name" />
        <button>Save</button>
      </Modal>
    </>
  )
}

describe('Modal', () => {
  it('moves focus into the dialog and back to the opener when it closes', async () => {
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Open it' })
    await userEvent.click(opener)
    expect(screen.getByLabelText('Name')).toHaveFocus()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('keeps Tab and Shift+Tab inside the dialog', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Open it' }))

    await userEvent.tab() // Name -> Save
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus()
    await userEvent.tab() // Save -> wraps to Close
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
    await userEvent.tab({ shift: true }) // Close -> wraps back to Save
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus()
  })

  it('closes with Escape', async () => {
    const onClose = vi.fn()
    render(
      <Modal open title="Hello" onClose={onClose}>
        <p>Content</p>
      </Modal>,
    )
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('stops the page behind it from scrolling while open', () => {
    const { rerender } = render(
      <Modal open title="Hello" onClose={() => {}}>
        <p>Content</p>
      </Modal>,
    )
    expect(document.body.style.overflow).toBe('hidden')

    rerender(
      <Modal open={false} title="Hello" onClose={() => {}}>
        <p>Content</p>
      </Modal>,
    )
    expect(document.body.style.overflow).toBe('')
  })
})