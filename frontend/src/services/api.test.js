import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api, { setUnauthorizedHandler } from './api'

const originalAdapter = api.defaults.adapter

// Builds the answer a server would give, without any network
function respond(config, status, data = {}) {
  const response = { data, status, statusText: String(status), headers: {}, config }
  if (status >= 400) {
    return Promise.reject(new AxiosError(`Request failed with status ${status}`, 'ERR_BAD_REQUEST', config, null, response))
  }
  return Promise.resolve(response)
}

describe('the shared API client', () => {
  let calls

  beforeEach(() => {
    calls = []
    document.cookie = 'csrftoken=test-token; path=/'
    setUnauthorizedHandler(() => {})
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
    document.cookie = 'csrftoken=; Max-Age=0; path=/'
  })

  it('adds the CSRF header to changing requests only', async () => {
    api.defaults.adapter = (config) => {
      calls.push(config)
      return respond(config, 200)
    }
    await api.get('/employees/')
    await api.post('/employees/', {})
    expect(calls[0].headers['X-CSRFToken']).toBeUndefined()
    expect(calls[1].headers['X-CSRFToken']).toBe('test-token')
  })

  it('refreshes the session once and repeats the request after a 401', async () => {
    let attempts = 0
    api.defaults.adapter = (config) => {
      calls.push(config.url)
      if (config.url === '/employees/') {
        attempts += 1
        return attempts === 1 ? respond(config, 401) : respond(config, 200, { ok: true })
      }
      return respond(config, 200) // the refresh request
    }
    const response = await api.get('/employees/')
    expect(response.data).toEqual({ ok: true })
    expect(calls).toEqual(['/employees/', '/auth/refresh/', '/employees/'])
  })

  it('does not try to refresh when a login attempt itself is refused', async () => {
    api.defaults.adapter = (config) => {
      calls.push(config.url)
      return respond(config, 401)
    }
    await expect(api.post('/auth/login/', {})).rejects.toBeTruthy()
    expect(calls).toEqual(['/auth/login/'])
  })

  it('tells the app the user is signed out when the refresh also fails', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    api.defaults.adapter = (config) => {
      calls.push(config.url)
      return respond(config, 401)
    }
    await expect(api.get('/auth/me/')).rejects.toBeTruthy()
    expect(calls).toEqual(['/auth/me/', '/auth/refresh/'])
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })
})