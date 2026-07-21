/**
 * ShareCertificateModal — Step 3 (Seller shares with buyer)
 *
 * Generates a QR code + verify link and optionally sends a Gmail alert to the buyer.
 * POST /api/certificates/<parcel_id>/share/
 */

import { useState } from 'react'

const API = 'http://localhost:8000/api'

export default function ShareCertificateModal({ parcel, onClose }) {
  const [buyerEmail, setBuyerEmail] = useState('')
  const [buyerName,  setBuyerName]  = useState('')
  const [loading,    setLoading]    = useState(false)
  const [result,     setResult]     = useState(null)
  const [error,      setError]      = useState(null)
  const [copied,     setCopied]     = useState(false)

  const handleShare = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const token = localStorage.getItem('dlvs_access') || ''
      const res = await fetch(`${API}/certificates/${parcel.parcel_id}/share/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ buyer_email: buyerEmail.trim(), buyer_name: buyerName.trim() || 'Buyer' }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.detail || 'Share request failed.')
      }

      const data = await res.json()
      setResult(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const copyLink = () => {
    navigator.clipboard.writeText(result?.verify_link || '').catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-surface-container-lowest w-full max-w-md rounded-2xl shadow-2xl border border-outline-variant/30 overflow-hidden">

        {/* Header */}
        <div className="bg-secondary px-6 py-5 flex items-center justify-between">
          <div>
            <h2 className="text-on-secondary font-bold text-xl">Share Certificate</h2>
            <p className="text-on-secondary/70 text-sm mt-0.5">Parcel {parcel.parcel_id} — {parcel.owner_name}</p>
          </div>
          <button onClick={onClose} className="text-on-secondary/60 hover:text-on-secondary p-1" aria-label="Close">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="p-6 space-y-5">

          {error && (
            <div className="flex items-start gap-3 p-3 bg-error-container/20 border border-error/30 rounded-xl">
              <span className="material-symbols-outlined text-error text-xl flex-shrink-0">error</span>
              <p className="text-sm text-on-error-container">{error}</p>
            </div>
          )}

          {!result ? (
            <form onSubmit={handleShare} className="space-y-4">
              <div className="p-4 bg-surface-container rounded-xl border border-outline-variant/20 space-y-1">
                <p className="text-xs text-on-surface-variant uppercase tracking-wider">What happens</p>
                <p className="text-sm text-on-surface">A unique verification link and QR code will be generated for this certificate. If you enter the buyer&apos;s email, a Gmail notification is sent with the link so they can verify before paying.</p>
              </div>

              <div>
                <label htmlFor="bname" className="block text-xs font-medium text-on-surface-variant mb-1">Buyer Name</label>
                <input id="bname" type="text" value={buyerName} placeholder="e.g. Abel Conteh"
                  onChange={e => setBuyerName(e.target.value)}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-2.5 px-4 text-sm text-on-surface outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary transition-all" />
              </div>

              <div>
                <label htmlFor="bemail" className="block text-xs font-medium text-on-surface-variant mb-1">Buyer Email (optional)</label>
                <input id="bemail" type="email" value={buyerEmail} placeholder="buyer@example.com"
                  onChange={e => setBuyerEmail(e.target.value)}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-2.5 px-4 text-sm text-on-surface outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary transition-all" />
                <p className="text-xs text-on-surface-variant mt-1">Leave blank to just generate the link and QR code.</p>
              </div>

              <button type="submit" disabled={loading}
                className="w-full bg-secondary text-on-secondary py-3.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:shadow-lg active:scale-[0.98] transition-all disabled:opacity-60">
                {loading
                  ? <><span className="material-symbols-outlined animate-spin text-lg">refresh</span>Generating…</>
                  : <><span className="material-symbols-outlined text-lg">share</span>Generate Link &amp; Notify Buyer</>}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {/* QR Code */}
              {result.qr_code && (
                <div className="flex flex-col items-center gap-3">
                  <img src={result.qr_code} alt="Verification QR Code" className="w-44 h-44 rounded-xl border border-outline-variant/30 shadow-sm" />
                  <p className="text-xs text-on-surface-variant">Buyer scans this to open the verify page</p>
                </div>
              )}

              {/* Verify link */}
              <div className="p-4 bg-surface-container rounded-xl border border-outline-variant/30">
                <p className="text-xs text-on-surface-variant uppercase tracking-wider mb-2">Verification Link</p>
                <p className="font-mono text-xs break-all text-primary mb-3">{result.verify_link}</p>
                <button onClick={copyLink}
                  className="w-full bg-primary text-on-primary py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-all">
                  <span className="material-symbols-outlined text-sm">{copied ? 'check' : 'content_copy'}</span>
                  {copied ? 'Copied!' : 'Copy Link'}
                </button>
              </div>

              {/* Email status */}
              {buyerEmail && (
                <div className={`p-3 rounded-xl border flex items-center gap-3 ${
                  result.email_sent
                    ? 'bg-secondary-container/10 border-secondary/20'
                    : 'bg-tertiary-container/10 border-tertiary/20'
                }`}>
                  <span className={`material-symbols-outlined ${result.email_sent ? 'text-secondary' : 'text-tertiary'}`}>
                    {result.email_sent ? 'mark_email_read' : 'mail_off'}
                  </span>
                  <p className="text-sm">
                    {result.email_sent
                      ? `Gmail notification sent to ${buyerEmail}`
                      : 'Email not sent — check GMAIL_USER / GMAIL_APP_PASSWORD in backend .env'}
                  </p>
                </div>
              )}

              <button onClick={onClose}
                className="w-full border border-outline text-primary py-3 rounded-xl text-sm font-semibold hover:bg-surface-container-high transition-all">
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
