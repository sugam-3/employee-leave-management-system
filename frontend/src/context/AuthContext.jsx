import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { setUnauthorizedHandler } from '../services/api'
import * as authService from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true) // true until we know if someone is logged in

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null))

    let active = true
    ;(async () => {
      try {
        await authService.ensureCsrf() // makes Django set the csrftoken cookie
        const me = await authService.getMe() // succeeds only if the cookies are valid
        if (active) setUser(me)
      } catch {
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const me = await authService.login(email, password)
    setUser(me)
    return me
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // Even if the request fails we still sign out locally
    } finally {
      setUser(null)
    }
  }, [])

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// The hook lives next to the provider on purpose, so every page can import both from one place.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}