import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../context/AuthContext'
import { ProtectedRoute, PublicOnlyRoute } from './ProtectedRoute'

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }))

function renderAt(path, auth) {
  useAuth.mockReturnValue(auth)
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<p>Login page</p>} />
        </Route>
        <Route path="/unauthorized" element={<p>Access denied</p>} />
        <Route element={<ProtectedRoute allowedRoles={['EMPLOYEE']} />}>
          <Route path="/employee/dashboard" element={<p>Employee area</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('route protection', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sends visitors who are not signed in to the login page', () => {
    renderAt('/employee/dashboard', { user: null, loading: false })
    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  it('shows a loading screen while it is still finding out who is signed in', () => {
    renderAt('/employee/dashboard', { user: null, loading: true })
    expect(screen.getByText(/loading/i)).toBeInTheDocument()
    expect(screen.queryByText('Login page')).not.toBeInTheDocument()
  })

  it('lets the right role in', () => {
    renderAt('/employee/dashboard', { user: { role: 'EMPLOYEE' }, loading: false })
    expect(screen.getByText('Employee area')).toBeInTheDocument()
  })

  it('turns the wrong role away', () => {
    renderAt('/employee/dashboard', { user: { role: 'MANAGER' }, loading: false })
    expect(screen.getByText('Access denied')).toBeInTheDocument()
    expect(screen.queryByText('Employee area')).not.toBeInTheDocument()
  })

  it('sends a signed-in person away from the login page to their own area', () => {
    renderAt('/login', { user: { role: 'EMPLOYEE' }, loading: false })
    expect(screen.getByText('Employee area')).toBeInTheDocument()
  })
})