import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import useApiQuery from './useApiQuery'

describe('useApiQuery', () => {
  it('starts loading, then provides the data', async () => {
    const fetcher = vi.fn().mockResolvedValue({ hello: 'world' })
    const { result } = renderHook(() => useApiQuery(fetcher, { page: 1 }))

    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.data).toEqual({ hello: 'world' })
    expect(result.current.error).toBeNull()
    expect(fetcher).toHaveBeenCalledWith({ page: 1 })
  })

  it('reports a readable error when the request fails', async () => {
    const fetcher = vi.fn().mockRejectedValue({ response: { status: 400, data: { detail: 'Nope.' } } })
    const { result } = renderHook(() => useApiQuery(fetcher, {}))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBe('Nope.')
    expect(result.current.data).toBeNull()
  })

  it('asks the server again when reload is called', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true })
    const { result } = renderHook(() => useApiQuery(fetcher, {}))
    await waitFor(() => expect(result.current.loading).toBe(false))

    act(() => result.current.reload())
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2))
  })
})