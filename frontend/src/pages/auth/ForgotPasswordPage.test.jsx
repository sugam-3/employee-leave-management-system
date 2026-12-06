import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { forgotPassword } from '../../services/authService'
import ForgotPasswordPage from './ForgotPasswordPage'

vi.mock('../../services/authService', () => ({ forgotPassword: vi.fn() }))
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

function setup() {
  render(
    <MemoryRouter>
      <ForgotPasswordPage />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

describe('ForgotPasswordPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('checks the email address before asking the server', async () => {
    const user = setup()
    await user.type(screen.getByLabelText(/email/i), 'nope')
    await user.click(screen.getByRole('button', { name: /send reset link/i }))
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(forgotPassword).not.toHaveBeenCalled()
  })

  it('gives the same neutral answer, which never reveals whether the account exists', async () => {
    forgotPassword.mockResolvedValue({})
    const user = setup()
    await user.type(screen.getByLabelText(/email/i), 'someone@example.com')
    await user.click(screen.getByRole('button', { name: /send reset link/i }))
    await waitFor(() => expect(forgotPassword).toHaveBeenCalledWith('someone@example.com'))
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
    expect(screen.getByText(/if an account with that email exists/i)).toBeInTheDocument()
  })
})