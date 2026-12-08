import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { fetchAuthSession, logoutApi } from '../services/authApi'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState({
    authenticated: false,
    oauth_enabled: false,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refreshSession = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setSession(await fetchAuthSession())
    } catch (requestError) {
      setSession({ authenticated: false, oauth_enabled: false })
      setError(requestError.message || 'Unable to check Google sign-in status.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const callbackFailed = params.has('auth_error')
    if (params.get('auth') === 'success') {
      setNotice('Signed in with Google. Your tasks are private to this account.')
      params.delete('auth')
    } else if (callbackFailed) {
      params.delete('auth_error')
    }
    if (window.location.search && !params.has('auth') && !params.has('auth_error')) {
      const remainingQuery = params.toString()
      const cleanUrl = `${window.location.pathname}${remainingQuery ? `?${remainingQuery}` : ''}${window.location.hash}`
      window.history.replaceState(null, '', cleanUrl)
    }
    refreshSession().then(() => {
      if (callbackFailed) setError('Google sign-in did not complete. Please try again.')
    })
  }, [refreshSession])

  const signIn = useCallback(() => {
    if (!session.oauth_enabled) {
      setError('Google sign-in is not configured on this server.')
      return
    }
    window.location.assign('/api/v1/auth/google')
  }, [session.oauth_enabled])

  const signOut = useCallback(async () => {
    setError('')
    try {
      await logoutApi()
      setSession((current) => ({ ...current, authenticated: false }))
      setNotice('')
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign out.')
    }
  }, [])

  const clearMessages = useCallback(() => {
    setError('')
    setNotice('')
  }, [])

  const value = useMemo(
    () => ({
      ...session,
      loading,
      error,
      notice,
      refreshSession,
      signIn,
      signOut,
      clearMessages,
    }),
    [session, loading, error, notice, refreshSession, signIn, signOut, clearMessages]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
