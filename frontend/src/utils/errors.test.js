import { describe, expect, it, vi } from 'vitest'
import { applyFieldErrors, getErrorMessage } from './errors'

const apiError = (data, status = 400) => ({ response: { status, data } })

describe('getErrorMessage', () => {
  it('explains a network failure when there is no response', () => {
    expect(getErrorMessage(new Error('Network Error'))).toMatch(/cannot reach the server/i)
  })

  it('uses the detail message sent by the server', () => {
    expect(getErrorMessage(apiError({ detail: 'Invalid email or password.' }, 401))).toBe(
      'Invalid email or password.',
    )
  })

  it('uses the first field error', () => {
    expect(getErrorMessage(apiError({ email: ['An account with this email already exists.'] }))).toBe(
      'An account with this email already exists.',
    )
  })

  it('handles an error that is a plain list', () => {
    expect(getErrorMessage(apiError(['Something specific went wrong.']))).toBe('Something specific went wrong.')
  })

  it('reads the first message when detail is a list', () => {
    expect(getErrorMessage(apiError({ detail: ['This account has been deactivated.'] }))).toBe(
      'This account has been deactivated.',
    )
  })

  it('falls back to a friendly message for an HTML error page', () => {
    expect(getErrorMessage(apiError('<html>Server Error</html>', 500), 'Try again later.')).toBe('Try again later.')
  })
})

describe('applyFieldErrors', () => {
  it('puts server errors on the matching form fields and says it did', () => {
    const setError = vi.fn()
    const applied = applyFieldErrors(apiError({ email: ['Already taken.'], other: ['x'] }), setError, ['email'])
    expect(applied).toBe(true)
    expect(setError).toHaveBeenCalledTimes(1)
    expect(setError).toHaveBeenCalledWith('email', { type: 'server', message: 'Already taken.' })
  })

  it('returns false when no field matches, so the caller can show a toast instead', () => {
    const setError = vi.fn()
    expect(applyFieldErrors(apiError({ detail: 'Nope.' }), setError, ['email'])).toBe(false)
    expect(setError).not.toHaveBeenCalled()
  })
})