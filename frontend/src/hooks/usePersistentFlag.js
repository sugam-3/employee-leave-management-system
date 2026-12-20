import { useEffect, useState } from 'react'

export default function usePersistentFlag(key, initial = false) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored === null ? initial : stored === '1'
    } catch {
      return initial // storage blocked: the choice just will not be remembered
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, value ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [key, value])

  return [value, setValue]
}