import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { toast } from 'react-toastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../../context/AuthContext'
import LoginPage from './LoginPage'

vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }))
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

const login = vi.fn()

function setup() {
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    login.mockReset()
    useAuth.mockReturnValue({ login })
  })

  it('asks for both fields and does not call the server when they are empty', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(await screen.findByText('Email is required')).toBeInTheDocument()
    expect(screen.getByText('Password is required')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })

  it('rejects something that is not an email address', async () => {
    const user = setup()
    await user.type(screen.getByLabelText(/email/i), 'not-an-email')
    await user.type(screen.getByLabelText(/password/i), 'secret')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })

  it('sends valid details to the login function', async () => {
    login.mockResolvedValue({ role: 'EMPLOYEE' })
    const user = setup()
    await user.type(screen.getByLabelText(/email/i), 'eli@example.com')
    await user.type(screen.getByLabelText(/password/i), 'Secret-123!')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => expect(login).toHaveBeenCalledWith('eli@example.com', 'Secret-123!'))
  })

  it('shows the server message when the login is refused', async () => {
    login.mockRejectedValue({ response: { status: 401, data: { detail: 'Invalid email or password.' } } })
    const user = setup()
    await user.type(screen.getByLabelText(/email/i), 'eli@example.com')
    await user.type(screen.getByLabelText(/password/i), 'wrong')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Invalid email or password.'))
  })
})