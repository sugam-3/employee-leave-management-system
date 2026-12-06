import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import TextField from './TextField'

describe('TextField', () => {
  it('shows its label and a marker for required fields', () => {
    render(<TextField label="Email" name="email" required />)
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByText('*')).toBeInTheDocument()
  })

  it('shows a hint when there is no error', () => {
    render(<TextField label="Code" name="code" hint="Must be unique." />)
    expect(screen.getByText('Must be unique.')).toBeInTheDocument()
  })

  it('shows the error instead of the hint and marks the field invalid', () => {
    render(<TextField label="Code" name="code" hint="Must be unique." error="Code is required" />)
    expect(screen.getByText('Code is required')).toBeInTheDocument()
    expect(screen.queryByText('Must be unique.')).not.toBeInTheDocument()
    expect(screen.getByLabelText(/code/i)).toHaveAttribute('aria-invalid', 'true')
  })
})