import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import usePersistentFlag from './usePersistentFlag'

describe('usePersistentFlag', () => {
  beforeEach(() => localStorage.clear())

  it('starts with the default when nothing is saved', () => {
    const { result } = renderHook(() => usePersistentFlag('test-flag', false))
    expect(result.current[0]).toBe(false)
  })

  it('saves a change', () => {
    const { result } = renderHook(() => usePersistentFlag('test-flag', false))
    act(() => result.current[1](true))
    expect(result.current[0]).toBe(true)
    expect(localStorage.getItem('test-flag')).toBe('1')
  })

  it('restores the saved value', () => {
    localStorage.setItem('test-flag', '1')
    const { result } = renderHook(() => usePersistentFlag('test-flag', false))
    expect(result.current[0]).toBe(true)
  })
})