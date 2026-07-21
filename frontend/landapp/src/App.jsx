import { useState, useEffect, createContext, useContext } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import VerifyPage from './pages/VerifyPage'
import AdminDashboard from './pages/AdminDashboard'
import SellerDashboard from './pages/SellerDashboard'

// ── Minimal hash router ───────────────────────────────────────────────────────
// Routes:  '/'       → LandingPage  (public)
//          '/verify' → VerifyPage   (public — certificate upload & hash check)
//          '/login'  → LoginPage    (public)
//          '/admin'  → AdminDashboard (protected — redirects to /login if no token)
//
// Usage anywhere in the tree:
//   const { navigate } = useRouter()

export const RouterContext = createContext(null)

export function useRouter() {
  return useContext(RouterContext)
}

function getPath() {
  const hash = window.location.hash
  if (!hash || hash === '#' || hash === '#/') return '/'
  return hash.replace(/^#/, '') || '/'
}

// ── Protected route wrapper ───────────────────────────────────────────────────
function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth()
  const { navigate } = useRouter()

  useEffect(() => {
    if (!isAuthenticated) {
      // Replace the current hash so the back-button doesn't loop
      window.location.replace('#/login')
    }
  }, [isAuthenticated])

  if (!isAuthenticated) return null
  return children
}

// ── Router ────────────────────────────────────────────────────────────────────
function Router() {
  const [path, setPath] = useState(getPath)

  useEffect(() => {
    const onHashChange = () => setPath(getPath())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = (to) => {
    window.location.hash = to
  }

  let page
  if (path === '/admin') {
    page = (
      <ProtectedRoute>
        <AdminDashboard />
      </ProtectedRoute>
    )
  } else if (path === '/login') {
    page = <LoginPage />
  } else if (path === '/seller') {
    page = <SellerDashboard />
  } else if (path === '/verify') {
    page = <VerifyPage />
  } else {
    page = <LandingPage />
  }

  return (
    <RouterContext.Provider value={{ path, navigate }}>
      {page}
    </RouterContext.Provider>
  )
}

// ── Root ──────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <AuthProvider>
      <Router />
    </AuthProvider>
  )
}
