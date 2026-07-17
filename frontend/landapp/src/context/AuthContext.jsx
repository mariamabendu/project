import { createContext, useContext, useState, useCallback } from 'react'

const API = 'http://localhost:8000/api'

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Decode a JWT payload without a library (base64url → JSON). */
function decodeToken(token) {
  try {
    const payload = token.split('.')[1]
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(decoded)
  } catch {
    return null
  }
}

/** Returns true if the token is present and not yet expired. */
function isTokenValid(token) {
  if (!token) return false
  const payload = decodeToken(token)
  if (!payload?.exp) return false
  // exp is in seconds; Date.now() is in ms
  return payload.exp * 1000 > Date.now()
}

// ── Storage keys ──────────────────────────────────────────────────────────────
const ACCESS_KEY  = 'dlvs_access'
const REFRESH_KEY = 'dlvs_refresh'
const USER_KEY    = 'dlvs_user'

// ── Context ───────────────────────────────────────────────────────────────────
export const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [accessToken, setAccessToken] = useState(
    () => localStorage.getItem(ACCESS_KEY) || null
  )
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY)) || null
    } catch {
      return null
    }
  })
  const [authError, setAuthError] = useState(null)
  const [authLoading, setAuthLoading] = useState(false)

  /** True when we have a non-expired access token. */
  const isAuthenticated = isTokenValid(accessToken)

  /**
   * POST /api/auth/login/ with username + password.
   * Stores tokens in localStorage and user info in state.
   * Returns { ok: true } or { ok: false, error: string }.
   */
  const login = useCallback(async (username, password) => {
    setAuthLoading(true)
    setAuthError(null)
    try {
      const res = await fetch(`${API}/auth/login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        const msg = data.detail || data.non_field_errors?.[0] || 'Invalid credentials'
        setAuthError(msg)
        setAuthLoading(false)
        return { ok: false, error: msg }
      }

      const data = await res.json()
      const payload = decodeToken(data.access)

      // Persist tokens
      localStorage.setItem(ACCESS_KEY,  data.access)
      localStorage.setItem(REFRESH_KEY, data.refresh)

      // Build user profile from JWT payload claims
      const profile = {
        username:    payload?.username    || username,
        fullName:    payload?.full_name   || username,
        isStaff:     payload?.is_staff    ?? false,
        isSuperuser: payload?.is_superuser ?? false,
      }
      localStorage.setItem(USER_KEY, JSON.stringify(profile))

      setAccessToken(data.access)
      setUser(profile)
      setAuthLoading(false)
      return { ok: true }
    } catch (err) {
      const msg = 'Could not reach the server. Is the backend running?'
      setAuthError(msg)
      setAuthLoading(false)
      return { ok: false, error: msg }
    }
  }, [])

  /**
   * Silently exchange refresh token for a new access token.
   * Called automatically before requests when the access token is near expiry.
   * Returns the new access token string or null on failure.
   */
  const refresh = useCallback(async () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY)
    if (!refreshToken) return null
    try {
      const res = await fetch(`${API}/auth/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: refreshToken }),
      })
      if (!res.ok) return null
      const data = await res.json()
      localStorage.setItem(ACCESS_KEY, data.access)
      setAccessToken(data.access)
      return data.access
    } catch {
      return null
    }
  }, [])

  /** Clear all auth state and storage. */
  const logout = useCallback(() => {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
    localStorage.removeItem(USER_KEY)
    setAccessToken(null)
    setUser(null)
    setAuthError(null)
  }, [])

  /**
   * Authenticated fetch wrapper.
   * Automatically attaches the Bearer token and retries once after a refresh
   * if the server returns 401.
   */
  const authFetch = useCallback(async (url, options = {}) => {
    let token = accessToken

    // Proactively refresh if token is expired
    if (!isTokenValid(token)) {
      token = await refresh()
      if (!token) {
        logout()
        return null
      }
    }

    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    }

    let res = await fetch(url, { ...options, headers })

    // One retry on 401 (token may have just expired mid-flight)
    if (res.status === 401) {
      token = await refresh()
      if (!token) { logout(); return null }
      res = await fetch(url, {
        ...options,
        headers: { ...headers, Authorization: `Bearer ${token}` },
      })
    }

    return res
  }, [accessToken, refresh, logout])

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      accessToken,
      authLoading,
      authError,
      login,
      logout,
      refresh,
      authFetch,
    }}>
      {children}
    </AuthContext.Provider>
  )
}
