import { createContext, useContext, useState, useCallback } from 'react'

const API = 'http://localhost:8000/api'

// ── Helpers ───────────────────────────────────────────────────────────────────

function decodeToken(token) {
  try {
    const payload = token.split('.')[1]
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(decoded)
  } catch {
    return null
  }
}

function isTokenValid(token) {
  if (!token) return false
  const payload = decodeToken(token)
  if (!payload?.exp) return false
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
    try { return JSON.parse(localStorage.getItem(USER_KEY)) || null }
    catch { return null }
  })
  const [authError,   setAuthError]   = useState(null)
  const [authLoading, setAuthLoading] = useState(false)

  /** True when we have a non-expired access token — checks both state and localStorage. */
  const isAuthenticated = isTokenValid(accessToken) || isTokenValid(localStorage.getItem(ACCESS_KEY))

  // ── Internal helper ───────────────────────────────────────────────────────

  function _persistSession(accessJwt, refreshJwt, profile) {
    localStorage.setItem(ACCESS_KEY,  accessJwt)
    localStorage.setItem(REFRESH_KEY, refreshJwt)
    localStorage.setItem(USER_KEY,    JSON.stringify(profile))
    setAccessToken(accessJwt)
    setUser(profile)
  }

  // ── Username + password ───────────────────────────────────────────────────

  const login = useCallback(async (username, password) => {
    setAuthLoading(true)
    setAuthError(null)
    try {
      const res = await fetch(`${API}/auth/login/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ username, password }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        const msg  = data.detail || data.non_field_errors?.[0] || 'Invalid credentials'
        setAuthError(msg)
        setAuthLoading(false)
        return { ok: false, error: msg }
      }

      const data    = await res.json()
      const payload = decodeToken(data.access)
      const profile = {
        username:    payload?.username    || username,
        fullName:    payload?.full_name   || username,
        wallet:      null,
        authMethod:  'password',
        isStaff:     payload?.is_staff    ?? false,
        isSuperuser: payload?.is_superuser ?? false,
      }
      _persistSession(data.access, data.refresh, profile)
      setAuthLoading(false)
      return { ok: true }
    } catch {
      const msg = 'Could not reach the server. Is the backend running?'
      setAuthError(msg)
      setAuthLoading(false)
      return { ok: false, error: msg }
    }
  }, [])

  // ── MetaMask / wallet login ───────────────────────────────────────────────

  const loginWithMetaMask = useCallback(async () => {
    setAuthLoading(true)
    setAuthError(null)

    try {
      // 1. MetaMask installed?
      if (!window.ethereum) {
        const msg = 'MetaMask is not installed. Please install the MetaMask browser extension.'
        setAuthError(msg)
        setAuthLoading(false)
        return { ok: false, error: msg }
      }

      // 2. Request account access
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' })
      const address   = accounts[0].toLowerCase()

      // 3. Get a one-time nonce + message from the backend
      const nonceRes = await fetch(`${API}/auth/wallet/nonce/?address=${address}`)
      if (!nonceRes.ok) {
        const msg = 'Failed to fetch sign-in nonce from server.'
        setAuthError(msg)
        setAuthLoading(false)
        return { ok: false, error: msg }
      }
      const { message } = await nonceRes.json()

      // 4. Ask MetaMask to sign (personal_sign — no gas, no transaction)
      const signature = await window.ethereum.request({
        method: 'personal_sign',
        params: [message, address],
      })

      // 5. Backend verifies signature → issues JWT
      const verifyRes = await fetch(`${API}/auth/wallet/verify/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ address, signature }),
      })

      if (!verifyRes.ok) {
        const data = await verifyRes.json().catch(() => ({}))
        const msg  = data.detail || 'Wallet verification failed.'
        setAuthError(msg)
        setAuthLoading(false)
        return { ok: false, error: msg }
      }

      const data    = await verifyRes.json()
      const payload = decodeToken(data.access)
      const short   = address.slice(0, 6) + '...' + address.slice(-4)
      const profile = {
        username:    address,
        fullName:    short,
        wallet:      address,
        authMethod:  'metamask',
        isStaff:     payload?.is_staff    ?? false,
        isSuperuser: payload?.is_superuser ?? false,
      }
      _persistSession(data.access, data.refresh, profile)
      setAuthLoading(false)
      return { ok: true }

    } catch (err) {
      const msg = err?.code === 4001
        ? 'Signature rejected. Please approve the MetaMask prompt to sign in.'
        : err?.message || 'MetaMask connection failed.'
      setAuthError(msg)
      setAuthLoading(false)
      return { ok: false, error: msg }
    }
  }, [])

  // ── Token refresh ─────────────────────────────────────────────────────────

  const refresh = useCallback(async () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY)
    if (!refreshToken) return null
    try {
      const res = await fetch(`${API}/auth/refresh/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ refresh: refreshToken }),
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

  // ── Logout ────────────────────────────────────────────────────────────────

  const logout = useCallback(() => {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
    localStorage.removeItem(USER_KEY)
    setAccessToken(null)
    setUser(null)
    setAuthError(null)
  }, [])

  // ── Authenticated fetch wrapper ───────────────────────────────────────────

  const authFetch = useCallback(async (url, options = {}) => {
    let token = accessToken

    if (!isTokenValid(token)) {
      token = await refresh()
      if (!token) { logout(); return null }
    }

    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    }

    let res = await fetch(url, { ...options, headers })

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
      loginWithMetaMask,
      logout,
      refresh,
      authFetch,
    }}>
      {children}
    </AuthContext.Provider>
  )
}
