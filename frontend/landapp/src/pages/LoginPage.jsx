import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useRouter } from '../App'

export default function LoginPage() {
  const { login, authLoading, authError } = useAuth()
  const { navigate } = useRouter()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})

  const validate = () => {
    const errors = {}
    if (!username.trim()) errors.username = 'Username is required'
    if (!password)         errors.password = 'Password is required'
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    const result = await login(username.trim(), password)
    if (result.ok) navigate('/admin')
  }

  return (
    <div className="min-h-screen bg-surface flex">

      {/* ── Left panel — branding ── */}
      <div className="hidden lg:flex flex-col justify-between w-[45%] bg-primary-container p-12">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="DLVS Logo" className="w-10 h-10 object-contain rounded-full" />
          <span className="text-headline-md font-headline-md font-bold text-primary">DLVS</span>
        </div>

        {/* Decorative grid */}
        <div className="flex-1 flex items-center justify-center py-12">
          <div className="relative">
            <div className="absolute -inset-8 bg-secondary-fixed/10 rounded-3xl blur-3xl" />
            <div className="relative grid grid-cols-5 gap-2">
              {Array.from({ length: 25 }).map((_, i) => (
                <div
                  key={i}
                  className={`w-14 h-14 rounded-xl flex items-center justify-center transition-all ${
                    i % 6 === 0 ? 'bg-secondary text-on-secondary shadow-lg' :
                    i % 4 === 0 ? 'bg-secondary-fixed/40 text-primary' :
                    'bg-white/10 text-primary-fixed/30'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">
                    {i % 6 === 0 ? 'verified' : i % 4 === 0 ? 'token' : 'lock'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tagline */}
        <div>
          <blockquote className="text-headline-md font-headline-md text-primary leading-snug mb-4">
            "Immutable records. Trusted ownership. Transparent governance."
          </blockquote>
          <p className="text-body-sm font-body-sm text-on-surface-variant">
            Digital Land Verification System — Ministry of Lands Portal
          </p>
        </div>
      </div>

      {/* ── Right panel — form ── */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-12">

        {/* Mobile logo */}
        <div className="flex items-center gap-3 mb-10 lg:hidden">
          <img src="/logo.png" alt="DLVS Logo" className="w-10 h-10 object-contain rounded-full" />
          <span className="text-headline-md font-headline-md font-bold text-primary">DLVS Admin</span>
        </div>

        <div className="w-full max-w-md">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-[32px] leading-[40px] font-bold text-primary tracking-tight mb-2">
              Welcome back
            </h1>
            <p className="text-body-md font-body-md text-on-surface-variant">
            Sign in to the Ministry certificate registry
            </p>
          </div>

          {/* Global error banner */}
          {authError && (
            <div className="flex items-start gap-3 p-4 mb-6 bg-error-container/20 border border-error/30 rounded-xl">
              <span className="material-symbols-outlined text-error mt-0.5 text-xl flex-shrink-0">error</span>
              <p className="text-body-sm font-body-sm text-on-error-container">{authError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">

            {/* Username */}
            <div>
              <label
                htmlFor="username"
                className="block text-label-md font-label-md text-on-surface-variant mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/60 text-xl">
                  person
                </span>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={e => { setUsername(e.target.value); setFieldErrors(p => ({ ...p, username: '' })) }}
                  placeholder="Enter your username"
                  className={`w-full bg-surface-container-lowest border rounded-xl py-3 pl-10 pr-4 text-body-md font-body-md text-on-surface outline-none transition-all
                    focus:ring-2 focus:ring-primary/30 focus:border-primary
                    ${fieldErrors.username ? 'border-error bg-error-container/10' : 'border-outline-variant hover:border-outline'}`}
                />
              </div>
              {fieldErrors.username && (
                <p className="mt-1 text-body-sm font-body-sm text-error flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">error</span>
                  {fieldErrors.username}
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="block text-label-md font-label-md text-on-surface-variant mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/60 text-xl">
                  lock
                </span>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setFieldErrors(p => ({ ...p, password: '' })) }}
                  placeholder="Enter your password"
                  className={`w-full bg-surface-container-lowest border rounded-xl py-3 pl-10 pr-12 text-body-md font-body-md text-on-surface outline-none transition-all
                    focus:ring-2 focus:ring-primary/30 focus:border-primary
                    ${fieldErrors.password ? 'border-error bg-error-container/10' : 'border-outline-variant hover:border-outline'}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant/60 hover:text-primary transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <span className="material-symbols-outlined text-xl">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-body-sm font-body-sm text-error flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">error</span>
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-primary text-on-primary py-3.5 rounded-xl font-label-md text-label-md flex items-center justify-center gap-2
                hover:shadow-xl active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed mt-2"
            >
              {authLoading ? (
                <>
                  <span className="material-symbols-outlined text-xl animate-spin">refresh</span>
                  Signing in…
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-xl">login</span>
                  Sign In to Ministry Portal
                </>
              )}
            </button>
          </form>

          {/* Back to landing */}
          <div className="mt-8 text-center">
            <button
              onClick={() => navigate('/')}
              className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 mx-auto"
            >
              <span className="material-symbols-outlined text-sm">arrow_back</span>
              Back to public site
            </button>
          </div>

          {/* Security note */}
          <div className="mt-8 p-4 bg-surface-container rounded-xl flex items-start gap-3 border border-outline-variant/30">
            <span className="material-symbols-outlined text-secondary text-xl flex-shrink-0 mt-0.5">shield</span>
            <div>
              <p className="text-label-md font-label-md text-primary mb-0.5">Secure access only</p>
              <p className="text-body-sm font-body-sm text-on-surface-variant">
                This portal is restricted to Ministry of Lands officials. Anchor certificate fingerprints (Phase 1) and monitor verification activity. Sessions expire after 8 hours.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
