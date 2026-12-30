import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { loginAdmin } from '../api/auth'
import { readSession, SESSION_ENDED_EVENT, writeSession } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession)

  const logout = useCallback(() => {
    writeSession(null)
    setSession(null)
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await loginAdmin(email, password)
    const next = { token: data.token, admin: data.admin }
    writeSession(next)
    setSession(next)
  }, [])

  /** Swaps in a new token, e.g. after a password change. */
  const replaceSession = useCallback((data) => {
    const next = { token: data.token, admin: data.admin }
    writeSession(next)
    setSession(next)
  }, [])

  useEffect(() => {
    window.addEventListener(SESSION_ENDED_EVENT, logout)
    return () => window.removeEventListener(SESSION_ENDED_EVENT, logout)
  }, [logout])

  const value = useMemo(
    () => ({ session, login, logout, replaceSession }),
    [session, login, logout, replaceSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
