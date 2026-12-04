import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { AuthContext, type AuthStatus, type AccountCreationOption } from '@/contexts/auth-context'
import { authService } from '@/services/auth-service'
import { AUTH_UNAUTHORIZED_EVENT } from '@/services/api'
import type { LoginPayload, RegisterPayload, User } from '@/types/auth'
import { ApiClientError } from '@/utils/api-error'
import { tokenStorage } from '@/utils/token-storage'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => tokenStorage.getUser())
  const [status, setStatus] = useState<AuthStatus>(() =>
    tokenStorage.getToken() ? 'loading' : 'anonymous',
  )

  useEffect(() => {
    let active = true
    const token = tokenStorage.getToken()

    if (!token) {
      setStatus('anonymous')
      return
    }

    const cachedUser = tokenStorage.getUser()
    authService
      .me()
      .then((profile) => {
        if (!active) return
        tokenStorage.updateUser(profile)
        setUser(profile)
        setStatus('authenticated')
      })
      .catch((error: unknown) => {
        if (!active) return

        if (error instanceof ApiClientError && error.status === 401) {
          tokenStorage.clear()
          setUser(null)
          setStatus('anonymous')
          return
        }

        if (cachedUser) {
          setUser(cachedUser)
          setStatus('authenticated')
        } else {
          tokenStorage.clear()
          setUser(null)
          setStatus('anonymous')
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null)
      setStatus('anonymous')
    }

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  const login = useCallback(async (payload: LoginPayload) => {
    const response = await authService.login(payload)
    if (!response?.accessToken) {
      throw new Error('Authentication failed: accessToken missing from response')
    }
    tokenStorage.setSession(response.accessToken, response.user)
    setUser(response.user)
    setStatus('authenticated')
    return response.user
  }, [])

  const register = useCallback(async (payload: RegisterPayload) => {
    const response = await authService.register(payload)
    if (!response?.accessToken) {
      throw new Error('Registration failed: accessToken missing from response')
    }
    tokenStorage.setSession(response.accessToken, response.user)
    setUser(response.user)
    setStatus('authenticated')
    return response.user
  }, [])

  const logout = useCallback(() => {
    tokenStorage.clear()
    setUser(null)
    setStatus('anonymous')
  }, [])

  // Determine the default account creation option based on auth status
  const accountCreationOption: AccountCreationOption = useMemo(() => {
    if (status === 'anonymous') {
      return 'register-user' // Show standard registration when not authenticated
    }
    if (status === 'authenticated') {
      // Check user role to determine appropriate option
      return user?.role === 'ORGANIZER' ? 'organizer-bootstrap' : 'admin-setup'
    }
    return 'register-user'
  }, [status, user?.role])

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated' && user !== null,
      login,
      register,
      logout,
      accountCreationOption,
    }),
    [user, status, login, register, logout, accountCreationOption],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
