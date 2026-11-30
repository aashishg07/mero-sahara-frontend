import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, ApiError, setLoggedOutHandler, tokens } from './api'

export type Me = {
  id: number
  user_type: string
  full_name: string
  email: string
  phone_number: string | null
  is_staff_account: boolean
  permissions: string[]
  timezone?: string
}

type AuthState = {
  me: Me | null
  loading: boolean
  login: (identifier: string, password: string) => Promise<void>
  logout: () => Promise<void>
  /** Hide UI only; the server enforces every call. */
  can: (...codes: string[]) => boolean
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  // Only wait for /auth/me/ when a session token exists; otherwise show login at once.
  const [loading, setLoading] = useState(() => !!tokens.access)

  useEffect(() => {
    setLoggedOutHandler(() => setMe(null))
    if (!tokens.access) return
    api
      .get<Me>('/auth/me/')
      .then((u) => setMe(u.user_type === 'admin' || u.is_staff_account ? u : null))
      .catch(() => tokens.clear())
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (identifier: string, password: string) => {
    const r = await api.post<{ user: Me; access: string; refresh: string }>('/auth/login/', {
      identifier,
      password,
      device_name: 'Admin dashboard',
      platform: 'web',
    })
    if (r.user.user_type !== 'admin' && !r.user.is_staff_account) {
      throw new ApiError(403, 'This account is not a staff account. Use the mobile app instead.')
    }
    tokens.set(r.access, r.refresh)
    setMe(r.user)
  }, [])

  const logout = useCallback(async () => {
    const refresh = tokens.refresh
    if (refresh) await api.post('/auth/session/logout/', { refresh }).catch(() => {})
    tokens.clear()
    setMe(null)
  }, [])

  const can = useCallback(
    (...codes: string[]) => !!me && codes.some((c) => me.permissions?.includes(c)),
    [me],
  )

  return <Ctx.Provider value={{ me, loading, login, logout, can }}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth outside AuthProvider')
  return v
}
