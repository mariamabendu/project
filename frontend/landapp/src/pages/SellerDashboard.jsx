/**
 * SellerDashboard — Land certificate owner portal
 * Shown after the owner logs in with their passkey and optionally links a wallet.
 */

import { useState, useEffect } from 'react'
import { useRouter } from '../App'
import Header from '../components/Header'
import Footer from '../components/Footer'

const API         = 'http://localhost:8000/api'
const USER_KEY    = 'dlvs_user'
const ACCESS_KEY  = 'dlvs_access'
const REFRESH_KEY = 'dlvs_refresh'

export default function SellerDashboard() {
  const { navigate } = useRouter()
  const [cert,         setCert]         = useState(null)
  const [loading,      setLoading]      = useState(true)
  const [error,        setError]        = useState(null)
  const [copied,       setCopied]       = useState(false)
  const [linkLoading,  setLinkLoading]  = useState(false)
  const [linkError,    setLinkError]    = useState(null)
  const [linkSuccess,  setLinkSuccess]  = useState(false)

  const user    = (() => { try { return JSON.parse(localStorage.getItem(USER_KEY)) } catch { return null } })()
  const token   = localStorage.getItem(ACCESS_KEY) || ''
  const parcelId = user?.parcelId || user?.username

  useEffect(() => {
    if (!parcelId || !token) { setLoading(false); return }
    fetch(`${API}/owner/me/`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(data => { setCert(data); setLoading(false) })
      .catch(() => { setError('Could not load certificate. Please log in again.'); setLoading(false) })
  }, [parcelId, token])

  const logout = () => {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
    localStorage.removeItem(USER_KEY)
    navigate('/login')
  }

  const copyLink = () => {
    if (!cert?.verify_link) return
    navigator.clipboard.writeText(cert.verify_link).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const waShare = () => {
    if (!cert) return
    const msg = [
      '🏡 *DLVS — My Land Certificate*',
      '',
      `Parcel ID: *${cert.parcel_id}*`,
      `Location: ${cert.location}`,
      `Status: ${cert.status}`,
      '',
      '✅ *Verify this certificate before any transaction:*',
      cert.verify_link,
      '',
      '_Ministry of Lands — Digital Land Verification System_',
    ].join('\n')
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  // ── Link wallet — owner is already authenticated, just proves address ─────
  const handleLinkWallet = async () => {
    setLinkError(null)
    if (!window.ethereum) {
      setLinkError('MetaMask is not installed.')
      return
    }
    setLinkLoading(true)
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' })
      const address  = accounts[0].toLowerCase()

      // Sign a simple proof-of-ownership message — no nonce endpoint needed,
      // no isOfficer check — just proves the owner controls this address.
      const message = [
        'Link this wallet to my DLVS certificate account.',
        `Parcel ID: ${parcelId}`,
        `Address: ${address}`,
        'This does not cost gas.',
      ].join('\n')

      const signature = await window.ethereum.request({
        method: 'personal_sign',
        params: [message, address],
      })

      const res = await fetch(`${API}/auth/owner/link-wallet/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ address, signature, nonce_message: message }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Wallet link failed.')

      // Update stored token and profile
      if (data.access) localStorage.setItem(ACCESS_KEY, data.access)
      const profile = JSON.parse(localStorage.getItem(USER_KEY) || '{}')
      localStorage.setItem(USER_KEY, JSON.stringify({ ...profile, wallet: address, authMethod: 'metamask' }))

      // Refresh cert to show linked wallet
      setLinkSuccess(true)
      setCert(prev => prev ? { ...prev, wallet_address: address } : prev)
    } catch (err) {
      if (err?.code === 4001) {
        setLinkError('Signature rejected in MetaMask.')
      } else {
        setLinkError(err.message || 'Wallet link failed.')
      }
    } finally {
      setLinkLoading(false)
    }
  }

  if (!token || !parcelId) {
    return (
      <div className="min-h-screen bg-surface-bright flex flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4 p-8">
            <p className="text-on-surface-variant">You are not logged in.</p>
            <button onClick={() => navigate('/login')} className="bg-primary text-on-primary px-6 py-3 rounded-xl text-sm font-semibold">
              Go to Owner Login
            </button>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-bright text-on-surface flex flex-col">
      <Header />

      <main className="flex-1 pt-24 pb-16 px-4 max-w-2xl mx-auto w-full">

        {/* Header card */}
        <div className="mb-6 p-5 bg-primary rounded-2xl flex items-center justify-between gap-4">
          <div>
            <p className="text-on-primary/60 text-xs uppercase tracking-widest mb-1">Certificate Owner</p>
            <h1 className="text-on-primary font-bold text-xl">{user?.fullName || parcelId}</h1>
          </div>
          <button onClick={logout} className="flex items-center gap-1.5 text-on-primary/60 hover:text-on-primary text-xs transition-colors">
            <span className="material-symbols-outlined text-sm">logout</span>Sign out
          </button>
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-on-surface-variant text-sm py-12 justify-center">
            <span className="material-symbols-outlined animate-spin text-sm">refresh</span>Loading your certificate…
          </div>
        )}

        {error && (
          <div className="p-4 bg-error-container/20 border border-error/30 rounded-xl text-sm text-on-error-container">{error}</div>
        )}

        {cert && (
          <div className="space-y-4">

            {/* Certificate card */}
            <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 bg-surface-container-low border-b border-outline-variant/20 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">description</span>
                  <p className="font-bold text-primary">Land Certificate</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                  cert.status === 'anchored' || cert.status === 'verified'
                    ? 'bg-secondary-container/30 text-on-secondary-container'
                    : 'bg-tertiary-container/30 text-on-tertiary-container'
                }`}>{cert.status?.replace('_', ' ')}</span>
              </div>
              <div className="p-5 space-y-3">
                {[
                  { label: 'Parcel ID',      value: cert.parcel_id,   mono: true },
                  { label: 'Registered Owner', value: cert.owner_name },
                  { label: 'Location',       value: cert.location },
                  { label: 'Area',           value: cert.area_sqm ? `${cert.area_sqm} sqm` : '—' },
                  { label: 'Issued',         value: cert.registered_at ? new Date(cert.registered_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—' },
                ].map(({ label, value, mono }) => (
                  <div key={label} className="flex justify-between items-start gap-4">
                    <span className="text-xs text-on-surface-variant flex-shrink-0 w-32">{label}</span>
                    <span className={`text-sm text-primary text-right ${mono ? 'font-mono' : ''}`}>{value}</span>
                  </div>
                ))}
                {cert.chain_tx_hash && (
                  <div className="pt-2 border-t border-outline-variant/20">
                    <p className="text-xs text-on-surface-variant mb-1">On-chain Tx</p>
                    <p className="font-mono text-xs text-primary break-all">{cert.chain_tx_hash}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Wallet status */}
            {cert.wallet_address ? (
              <div className="p-4 bg-secondary-container/10 border border-secondary/20 rounded-xl flex items-center gap-3">
                <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>account_balance_wallet</span>
                <div>
                  <p className="text-sm font-semibold text-primary">Wallet linked</p>
                  <p className="font-mono text-xs text-on-surface-variant">{cert.wallet_address}</p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-tertiary/20 overflow-hidden bg-tertiary-container/10">
                <div className="px-4 py-3 flex items-center gap-3">
                  <span className="material-symbols-outlined text-tertiary">account_balance_wallet</span>
                  <p className="text-sm text-on-surface-variant flex-1">No wallet linked yet</p>
                </div>

                {/* Link error */}
                {linkError && (
                  <div className="mx-4 mb-3 p-3 bg-error-container/20 border border-error/30 rounded-lg">
                    <p className="text-xs text-on-error-container">{linkError}</p>
                  </div>
                )}

                {/* Success */}
                {linkSuccess && (
                  <div className="mx-4 mb-3 p-3 bg-secondary-container/20 border border-secondary/30 rounded-lg">
                    <p className="text-xs text-on-secondary-container">✅ Wallet linked! You can now sign in with MetaMask.</p>
                  </div>
                )}

                <div className="px-4 pb-4">
                  <button
                    onClick={handleLinkWallet}
                    disabled={linkLoading}
                    className="w-full flex items-center justify-center gap-2 bg-[#f6851b] hover:bg-[#e2761b] text-white py-3 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] disabled:opacity-60"
                  >
                    {linkLoading ? (
                      <><span className="material-symbols-outlined animate-spin text-base">refresh</span>Connecting…</>
                    ) : (
                      <>
                        <svg width="18" height="18" viewBox="0 0 318.6 318.6" fill="none" aria-hidden="true">
                          <polygon fill="#E2761B" stroke="#E2761B" strokeLinecap="round" strokeLinejoin="round" points="274.1,35.5 174.6,109.4 193,65.8"/>
                          <polygon fill="#E4761B" stroke="#E4761B" strokeLinecap="round" strokeLinejoin="round" points="44.4,35.5 143.1,110.1 125.6,65.8"/>
                          <polygon fill="#233447" stroke="#233447" strokeLinecap="round" strokeLinejoin="round" points="106.8,247.4 140.6,230.9 111.4,208.1"/>
                          <polygon fill="#233447" stroke="#233447" strokeLinecap="round" strokeLinejoin="round" points="177.9,230.9 211.8,247.4 207.1,208.1"/>
                        </svg>
                        Link my MetaMask wallet
                      </>
                    )}
                  </button>
                  <p className="text-xs text-on-surface-variant/60 text-center mt-2">
                    Proves you control this wallet — no gas, no transaction
                  </p>
                </div>
              </div>
            )}

            {/* Share actions */}
            <div className="space-y-2">
              <p className="text-xs text-on-surface-variant uppercase tracking-wider px-1">Share with buyer</p>

              {/* WhatsApp */}
              <button onClick={waShare}
                className="w-full flex items-center justify-center gap-3 bg-[#25D366] hover:bg-[#20ba58] active:scale-[0.98] text-white py-4 rounded-xl text-sm font-bold transition-all shadow-sm">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                Share Verification Link via WhatsApp
              </button>

              {/* Copy */}
              <button onClick={copyLink}
                className="w-full flex items-center justify-center gap-2 border border-outline-variant text-on-surface-variant py-3 rounded-xl text-sm font-semibold hover:bg-surface-container-high transition-all">
                <span className="material-symbols-outlined text-sm">{copied ? 'check' : 'content_copy'}</span>
                {copied ? 'Copied!' : 'Copy Verification Link'}
              </button>
            </div>

            {/* Verify yourself — only shown after wallet is linked */}
            {cert.wallet_address && (
              <button
                onClick={() => {
                  window.location.hash = `/verify?parcel_id=${cert.parcel_id}`
                }}
                className="w-full flex items-center justify-center gap-2 text-secondary text-sm font-semibold hover:underline py-2"
              >
                <span className="material-symbols-outlined text-sm">fact_check</span>
                Verify my certificate
              </button>
            )}

          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
