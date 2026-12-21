import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Notice from './Notice'

describe('Notice', () => {
  it('shows information as a quiet note', () => {
    render(<Notice>Your request will be reviewed by HR.</Notice>)
    expect(screen.getByRole('note')).toHaveTextContent('Your request will be reviewed by HR.')
  })

  it('announces warnings politely and errors urgently', () => {
    const { unmount } = render(<Notice tone="warning">No manager assigned.</Notice>)
    expect(screen.getByRole('status')).toHaveTextContent('No manager assigned.')
    unmount()
    render(<Notice tone="danger">Could not calculate.</Notice>)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not calculate.')
  })
})