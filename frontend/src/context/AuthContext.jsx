import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, errorMessage, tokenStore } from '../services/api'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export const homeFor = (user) => (user ? `/${user.role}` : '/login')

/** Remembers who is logged in and shares it with every page. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(tokenStore.get()))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // After a refresh we still have the token, so ask the server who we are.
  const loadUser = useCallback(async () => {
    if (!tokenStore.get()) return
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/auth/me')
      setUser(data)
    } catch (problem) {
      if (problem.response?.status !== 401) setError(errorMessage(problem))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUser()
  }, [loadUser])

  useEffect(() => {
    const onEnded = () => {
      setUser(null)
      setNotice('Your session has ended. Please log in again.')
    }
    window.addEventListener('aptivora:session-ended', onEnded)
    return () => window.removeEventListener('aptivora:session-ended', onEnded)
  }, [])

  const acceptLogin = useCallback((data) => {
    tokenStore.set(data.access_token)
    setNotice('')
    setUser(data.user)
    return data.user
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      error,
      notice,
      retry: loadUser,
      acceptLogin,
      login: async (email, password) => acceptLogin((await api.post('/auth/login', { email, password })).data),
      register: async (form) => acceptLogin((await api.post('/auth/register', form)).data),
      logout: async () => {
        // Even if the server cannot be reached, this browser must forget the token.
        await api.post('/auth/logout').catch(() => {})
        tokenStore.clear()
        setNotice('')
        setUser(null)
      },
    }),
    [user, loading, error, notice, loadUser, acceptLogin],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
