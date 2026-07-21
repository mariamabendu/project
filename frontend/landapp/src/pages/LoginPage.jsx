/**
 * LoginPage — Unified login with role toggle
 *
 * Ministry Officer → MetaMask wallet signature only
 *                    Backend checks isOfficer() on-chain → grants /admin access
 *
 * Certificate Owner → Parcel ID + 6-digit passkey
 *                     → /seller dashboard
 */

import { useState } from 'react'
import { useRouter } from '../App'
import Header from '../components/Header'
import Footer from '../components/Footer'

const API         = 'http://localhost:8000/api'
const ACCESS_KEY  = 'dlvs_access'
const REFRESH_KEY = 'dlvs_refresh'
const USER_KEY    = 'dlvs_user'

// ── MetaMask icon ─────────────────────────────────────────────────────────────
function MetaMaskIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 318.6 318.6" fill="none" aria-hidden="true">
      <polygon fill="#E2761B" stroke="#E2761B" strokeLinecap="round" strokeLinejoin="round" points="274.1,35.5 174.6,109.4 193,65.8"/>
      <polygon fill="#E4761B" stroke="#E4761B" strokeLinecap="round" strokeLinejoin="round" points="44.4,35.5 143.1,110.1 125.6,65.8"/>
      <polygon fill="#D7C1B3" stroke="#D7C1B3" strokeLinecap="round" strokeLinejoin="round" points="238.3,206.8 211.8,247.4 268.5,263 284.8,207.7"/>
      <polygon fill="#D7C1B3" stroke="#D7C1B3" strokeLinecap="round" strokeLinejoin="round" points="33.9,207.7 50.1,263 106.8,247.4 80.3,206.8"/>
      <polygon fill="#D7C1B3" stroke="#D7C1B3" strokeLinecap="round" strokeLinejoin="round" points="103.6,138.2 87.8,162.1 144.1,164.6 142.1,104.1"/>
      <polygon fill="#D7C1B3" stroke="#D7C1B3" strokeLinecap="round" strokeLinejoin="round" points="214.9,138.2 175.9,103.4 174.6,164.6 230.8,162.1"/>
      <polygon fill="#233447" stroke="#233447" strokeLinecap="round" strokeLinejoin="round" points="106.8,247.4 140.6,230.9 111.4,208.1"/>
      <polygon fill="#233447" stroke="#233447" strokeLinecap="round" strokeLinejoin="round" points="177.9,230.9 211.8,247.4 207.1,208.1"/>
    </svg>
  )
}

export default function LoginPage() {
  const { navigate } = useRouter()

  const [role,     setRole]    = useState('officer')  // 'officer' | 'owner'
  const [loading,  setLoading] = useState(false)
  const [error,    setError]   = useState(null)

  // Owner fields
  const [parcelId, setParcelId] = useState('')
  const [passkey,  setPasskey]  = useState('')

  // ── Officer: wallet sign-in ──────────────────────────────────────────────

  const handleOfficerLogin = async () => {
    setError(null)
    if (!window.ethereum) {
      setError('MetaMask is not installed. Please install the MetaMask browser extension.')
      return
    }

    setLoading(true)
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' })
      const address  = accounts[0].toLowerCase()

      // 1. Get nonce
      const nonceRes = await fetch(`${API}/auth/wallet/nonce/?address=${address}`)
      if (!nonceRes.ok) throw new Error('Failed to get sign-in nonce from server.')
      const { message } = await nonceRes.json()

      // 2. Sign
      const signature = await window.ethereum.request({
        method: 'personal_sign',
        params: [message, address],
      })

      // 3. Verify — backend checks isOfficer() on-chain
      const verifyRes = await fetch(`${API}/auth/wallet/verify/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ address, signature }),
      })

      const data = await verifyRes.json()

      if (!verifyRes.ok) {
        throw new Error(data.detail || 'Wallet verification failed.')
      }

      if (!data.is_officer) {
        throw new Error(
          'This wallet is not registered as a Ministry Officer on-chain. ' +
          'Contact the Registry Authority to grant your wallet the Officer role.'
        )
      }

      // Persist session
      localStorage.setItem(ACCESS_KEY,  data.access)
      localStorage.setItem(REFRESH_KEY, data.refresh)
      const short = address.slice(0, 6) + '...' + address.slice(-4)
      localStorage.setItem(USER_KEY, JSON.stringify({
        username:    address,
        fullName:    short,
        wallet:      address,
        authMethod:  'metamask',
        isOfficer:   true,
        isStaff:     true,
        isSuperuser: false,
      }))

      navigate('/admin')
    } catch (err) {
      if (err?.code === 4001) {
        setError('Signature rejected. Please approve the MetaMask prompt to sign in.')
      } else {
        setError(err?.message || 'MetaMask connection failed.')
      }
    } finally {
      setLoading(false)
    }
  }

  // ── Owner: parcel ID + passkey ───────────────────────────────────────────

  const handleOwnerLogin = async (e) => {
    e.preventDefault()
    setError(null)
    if (!parcelId.trim()) { setError('Enter your Parcel ID.'); return }
    if (!passkey.trim())  { setError('Enter your 6-digit passkey.'); return }

    setLoading(true)
    try {
      const res = await fetch(`${API}/auth/owner/login/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ parcel_id: parcelId.trim().toUpperCase(), passkey: passkey.trim() }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Login failed. Check your Parcel ID and passkey.')
      }

      localStorage.setItem(ACCESS_KEY,  data.access)
      localStorage.setItem(REFRESH_KEY, data.refresh)
      localStorage.setItem(USER_KEY, JSON.stringify({
        username:    data.parcel_id,
        fullName:    data.owner_name,
        parcelId:    data.parcel_id,
        wallet:      data.wallet_address || null,
        authMethod:  'passkey',
        isOfficer:   false,
        isStaff:     false,
        isSuperuser: false,
        isOwner:     true,
      }))

      // First login → connect wallet, else go straight to dashboard
      if (data.needs_wallet) {
        // Carry state via sessionStorage so OwnerLoginPage can handle the wallet step
        sessionStorage.setItem('dlvs_owner_pending_wallet', JSON.stringify(data))
        navigate('/owner-login?step=connect-wallet')
      } else {
        navigate('/seller')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface-bright text-on-surface flex flex-col">
      <Header />

      <main className="flex-1 flex items-center justify-center px-4 py-24">
        <div className="w-full max-w-md">

          {/* Logo + title */}
          <div className="mb-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-container mb-5 overflow-hidden">
              <img src="/logo.png" alt="DLVS" className="w-14 h-14 object-contain" />
            </div>
            <h1 className="text-3xl font-bold text-primary tracking-tight mb-2">Sign In</h1>
            <p className="text-sm text-on-surface-variant">Digital Land Verification System</p>
          </div>

          {/* Role toggle */}
          <div className="flex bg-surface-container-low rounded-xl p-1 mb-6">
            {[
              { value: 'officer', label: 'Ministry Officer', icon: 'admin_panel_settings' },
              { value: 'owner',   label: 'Certificate Owner', icon: 'description' },
            ].map(({ value, label, icon }) => (
              <button
                key={value}
                onClick={() => { setRole(value); setError(null) }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                  role === value
                    ? 'bg-surface-container-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-base">{icon}</span>
                {label}
              </button>
            ))}
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-3 p-4 mb-5 bg-error-container/20 border border-error/30 rounded-xl">
              <span className="material-symbols-outlined text-error mt-0.5 text-xl flex-shrink-0">error</span>
              <p className="text-sm text-on-error-container">{error}</p>
            </div>
          )}

          <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-2xl shadow-sm p-8">

            {/* ── Officer panel ── */}
            {role === 'officer' && (
              <div className="space-y-5">
                <div className="text-center space-y-2 pb-2">
                  <p className="text-sm text-on-surface-variant">
                    Ministry Officers authenticate with their registered wallet — no password required.
                  </p>
                  <p className="text-xs text-on-surface-variant/60">
                    Your wallet must be registered as an Officer on the LandRegistry contract.
                  </p>
                </div>

                <button
                  onClick={handleOfficerLogin}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 bg-[#f6851b] hover:bg-[#e2761b] text-white py-4 rounded-xl text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-60 shadow-sm"
                >
                  {loading ? (
                    <><span className="material-symbols-outlined animate-spin text-lg">refresh</span>Connecting…</>
                  ) : (
                    <><MetaMaskIcon />Connect MetaMask — Officer Sign-in</>
                  )}
                </button>

                <div className="flex items-start gap-3 p-3 bg-surface-container rounded-xl border border-outline-variant/20">
                  <span className="material-symbols-outlined text-secondary text-lg flex-shrink-0 mt-0.5">shield</span>
                  <p className="text-xs text-on-surface-variant">
                    Signing with MetaMask proves you control this wallet address. The backend then calls
                    <code className="font-mono mx-1 text-primary">isOfficer()</code>
                    on-chain to confirm your authority. No password is stored.
                  </p>
                </div>
              </div>
            )}

            {/* ── Owner panel ── */}
            {role === 'owner' && (
              <form onSubmit={handleOwnerLogin} noValidate className="space-y-5">
                <div className="text-center pb-2">
                  <p className="text-sm text-on-surface-variant">
                    Use the credentials the Ministry sent you when your certificate was registered.
                  </p>
                </div>

                {/* Parcel ID */}
                <div>
                  <label htmlFor="pid" className="block text-sm font-medium text-on-surface-variant mb-1.5">
                    Parcel ID (Username)
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/60 text-xl">description</span>
                    <input
                      id="pid"
                      type="text"
                      value={parcelId}
                      autoComplete="username"
                      placeholder="e.g. SL-2940"
                      onChange={e => setParcelId(e.target.value.toUpperCase())}
                      className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-3 pl-10 pr-4 font-mono text-on-surface outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    />
                  </div>
                </div>

                {/* Passkey */}
                <div>
                  <label htmlFor="pk" className="block text-sm font-medium text-on-surface-variant mb-1.5">
                    6-Digit Passkey
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/60 text-xl">pin</span>
                    <input
                      id="pk"
                      type="text"
                      value={passkey}
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="one-time-code"
                      placeholder="000000"
                      onChange={e => setPasskey(e.target.value.replace(/\D/g, ''))}
                      className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-3 pl-10 pr-4 font-mono text-2xl tracking-[.3em] text-on-surface outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-primary text-on-primary py-3.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:shadow-xl active:scale-[0.98] transition-all disabled:opacity-60"
                >
                  {loading
                    ? <><span className="material-symbols-outlined animate-spin">refresh</span>Verifying…</>
                    : <><span className="material-symbols-outlined">login</span>Access My Certificate</>}
                </button>

                <div className="flex items-start gap-3 p-3 bg-surface-container rounded-xl border border-outline-variant/20">
                  <span className="material-symbols-outlined text-secondary text-lg flex-shrink-0 mt-0.5">info</span>
                  <p className="text-xs text-on-surface-variant">
                    Your Parcel ID and passkey were sent by the Ministry of Lands via WhatsApp or email when your certificate was issued.
                  </p>
                </div>
              </form>
            )}
          </div>

          {/* Back link */}
          <div className="mt-6 text-center">
            <button
              onClick={() => navigate('/')}
              className="text-sm text-on-surface-variant hover:text-primary transition-colors inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-sm">arrow_back</span>
              Back to public site
            </button>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  )
}
