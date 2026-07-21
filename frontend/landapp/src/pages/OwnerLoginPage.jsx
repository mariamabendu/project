/**
 * OwnerLoginPage — Land certificate owner login
 *
 * Step 1: Enter Parcel ID (username) + 6-digit passkey sent by Ministry
 * Step 2: First login → Connect MetaMask wallet (optional but recommended)
 * Step 3: Redirect to SellerDashboard
 */

import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useRouter } from '../App'
import Header from '../components/Header'
import Footer from '../components/Footer'

const API = 'http://localhost:8000/api'
const ACCESS_KEY  = 'dlvs_access'
const REFRESH_KEY = 'dlvs_refresh'
const USER_KEY    = 'dlvs_user'

export default function OwnerLoginPage() {
  const { navigate } = useRouter()

  const [step,       setStep]       = useState('login')  // 'login' | 'connect-wallet'
  const [parcelId,   setParcelId]   = useState('')
  const [passkey,    setPasskey]    = useState('')
  const [loading,    setLoading]    = useState(false)
  const [mmLoading,  setMmLoading]  = useState(false)
  const [error,      setError]      = useState(null)
  const [ownerData,  setOwnerData]  = useState(null)    // response from passkey login
  const [nonce,      setNonce]      = useState(null)    // for wallet linking

  // ── Step 1: Passkey login ────────────────────────────────────────────────

  const handlePasskeyLogin = async (e) => {
    e.preventDefault()
    setError(null)
    if (!parcelId.trim()) return setError('Enter your Parcel ID (e.g. SL-2940).')
    if (!passkey.trim())  return setError('Enter the 6-digit passkey from your email.')

    setLoading(true)
    try {
      const res = await fetch(`${API}/auth/owner/login/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ parcel_id: parcelId.trim().toUpperCase(), passkey: passkey.trim() }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.detail || 'Login failed. Check your Parcel ID and passkey.')
        setLoading(false)
        return
      }

      // Persist the token
      localStorage.setItem(ACCESS_KEY,  data.access)
      localStorage.setItem(REFRESH_KEY, data.refresh)
      const profile = {
        username:    data.parcel_id,
        fullName:    data.owner_name,
        parcelId:    data.parcel_id,
        wallet:      data.wallet_address || null,
        authMethod:  'passkey',
        isStaff:     false,
        isSuperuser: false,
        isOwner:     true,
      }
      localStorage.setItem(USER_KEY, JSON.stringify(profile))
      setOwnerData(data)

      if (data.needs_wallet) {
        // First login — prompt wallet connect
        setStep('connect-wallet')
      } else {
        // Already has wallet — go straight to seller dashboard
        navigate('/seller')
      }
    } catch {
      setError('Could not reach the server. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  // ── Step 2: Connect MetaMask wallet ─────────────────────────────────────

  const handleConnectWallet = async () => {
    setError(null)
    if (!window.ethereum) return setError('MetaMask is not installed.')

    setMmLoading(true)
    try {
      // Get accounts
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' })
      const address   = accounts[0].toLowerCase()

      // Build a nonce message locally (no backend call needed — we just need a signed proof)
      const nonceMsg = `Link this wallet to DLVS certificate ${ownerData.parcel_id}.\nAddress: ${address}\nThis does not cost gas.`
      setNonce(nonceMsg)

      // Ask MetaMask to sign
      const signature = await window.ethereum.request({
        method: 'personal_sign',
        params: [nonceMsg, address],
      })

      // Send to backend to save
      const token = localStorage.getItem(ACCESS_KEY) || ''
      const res = await fetch(`${API}/auth/owner/link-wallet/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ address, signature, nonce_message: nonceMsg }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.detail || 'Wallet linking failed.')
        setMmLoading(false)
        return
      }

      // Update stored token + profile
      localStorage.setItem(ACCESS_KEY, data.access)
      const profile = JSON.parse(localStorage.getItem(USER_KEY) || '{}')
      profile.wallet      = address
      profile.authMethod  = 'metamask'
      localStorage.setItem(USER_KEY, JSON.stringify(profile))

      navigate('/seller')
    } catch (err) {
      setError(err?.code === 4001 ? 'Signature rejected in MetaMask.' : err?.message || 'Wallet connection failed.')
    } finally {
      setMmLoading(false)
    }
  }

  const skipWallet = () => navigate('/seller')

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-surface-bright text-on-surface flex flex-col">
      <Header />

      <main className="flex-1 flex items-center justify-center px-4 py-24">
        <div className="w-full max-w-md">

          {/* Brand */}
          <div className="mb-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-container mb-5 overflow-hidden">
              <img src="/logo.png" alt="DLVS" className="w-14 h-14 object-contain" />
            </div>
            <h1 className="text-3xl font-bold text-primary tracking-tight mb-2">
              {step === 'login' ? 'Certificate Owner Login' : 'Connect Your Wallet'}
            </h1>
            <p className="text-body-md text-on-surface-variant">
              {step === 'login'
                ? 'Enter the credentials the Ministry sent to your email'
                : 'Link your MetaMask wallet for future secure logins'}
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-3 p-4 mb-5 bg-error-container/20 border border-error/30 rounded-xl">
              <span className="material-symbols-outlined text-error mt-0.5 text-xl flex-shrink-0">error</span>
              <p className="text-sm text-on-error-container">{error}</p>
            </div>
          )}

          {/* ── Step 1: Passkey form ── */}
          {step === 'login' && (
            <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-2xl shadow-sm p-8">
              <form onSubmit={handlePasskeyLogin} noValidate className="space-y-5">
                <div>
                  <label htmlFor="pid" className="block text-sm font-medium text-on-surface-variant mb-1.5">
                    Parcel ID (Username)
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/60 text-xl">description</span>
                    <input
                      id="pid" type="text" value={parcelId} autoComplete="username"
                      onChange={e => setParcelId(e.target.value.toUpperCase())}
                      placeholder="e.g. SL-2940"
                      className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-3 pl-10 pr-4 font-mono text-on-surface outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="pk" className="block text-sm font-medium text-on-surface-variant mb-1.5">
                    6-Digit Passkey
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/60 text-xl">pin</span>
                    <input
                      id="pk" type="text" value={passkey} inputMode="numeric"
                      maxLength={6} autoComplete="one-time-code"
                      onChange={e => setPasskey(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-3 pl-10 pr-4 font-mono text-xl tracking-[.3em] text-on-surface outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    />
                  </div>
                </div>

                <button type="submit" disabled={loading}
                  className="w-full bg-primary text-on-primary py-3.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:shadow-xl active:scale-[0.98] transition-all disabled:opacity-60">
                  {loading
                    ? <><span className="material-symbols-outlined animate-spin">refresh</span>Verifying…</>
                    : <><span className="material-symbols-outlined">login</span>Access My Certificate</>}
                </button>
              </form>

              <div className="mt-6 p-4 bg-surface-container rounded-xl flex items-start gap-3 border border-outline-variant/30">
                <span className="material-symbols-outlined text-secondary text-xl flex-shrink-0 mt-0.5">info</span>
                <p className="text-xs text-on-surface-variant">
                  Your username is your Parcel ID and your passkey was sent by the Ministry of Lands when your certificate was issued. Check your email.
                </p>
              </div>
            </div>
          )}

          {/* ── Step 2: Connect wallet ── */}
          {step === 'connect-wallet' && (
            <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-2xl shadow-sm p-8 space-y-5">

              <div className="p-4 bg-secondary-container/10 border border-secondary/20 rounded-xl flex items-start gap-3">
                <span className="material-symbols-outlined text-secondary text-2xl flex-shrink-0">check_circle</span>
                <div>
                  <p className="text-sm font-bold text-primary">Welcome, {ownerData?.owner_name}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">Parcel {ownerData?.parcel_id} — login successful</p>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-primary mb-2">Why connect a wallet?</h3>
                <ul className="space-y-2">
                  {[
                    'Next time you sign in, just click Connect MetaMask — no passkey needed',
                    'You become the verified on-chain owner of your certificate',
                    'You can approve transfers and sign documents cryptographically',
                  ].map(item => (
                    <li key={item} className="flex items-start gap-2 text-xs text-on-surface-variant">
                      <span className="material-symbols-outlined text-secondary text-sm mt-0.5 flex-shrink-0">check</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <button onClick={handleConnectWallet} disabled={mmLoading}
                className="w-full flex items-center justify-center gap-3 bg-[#f6851b] hover:bg-[#e2761b] text-white py-4 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] disabled:opacity-60">
                {mmLoading
                  ? <><span className="material-symbols-outlined animate-spin">refresh</span>Connecting…</>
                  : <>
                      <svg width="22" height="22" viewBox="0 0 318.6 318.6" fill="none" aria-hidden="true">
                        <polygon fill="#E2761B" stroke="#E2761B" strokeLinecap="round" strokeLinejoin="round" points="274.1,35.5 174.6,109.4 193,65.8"/>
                        <polygon fill="#E4761B" stroke="#E4761B" strokeLinecap="round" strokeLinejoin="round" points="44.4,35.5 143.1,110.1 125.6,65.8"/>
                        <polygon fill="#233447" stroke="#233447" strokeLinecap="round" strokeLinejoin="round" points="106.8,247.4 140.6,230.9 111.4,208.1"/>
                        <polygon fill="#233447" stroke="#233447" strokeLinecap="round" strokeLinejoin="round" points="177.9,230.9 211.8,247.4 207.1,208.1"/>
                      </svg>
                      Connect with MetaMask
                    </>}
              </button>

              <button onClick={skipWallet}
                className="w-full border border-outline-variant text-on-surface-variant py-3 rounded-xl text-sm hover:bg-surface-container-high transition-all">
                Skip for now — go to my dashboard
              </button>

              <p className="text-xs text-center text-on-surface-variant/60">
                You can always connect your wallet later from your dashboard.
              </p>
            </div>
          )}

          <div className="mt-6 text-center">
            <button onClick={() => navigate('/')}
              className="text-sm text-on-surface-variant hover:text-primary transition-colors inline-flex items-center gap-1">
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
