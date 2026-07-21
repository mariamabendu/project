import { useState, useRef, useEffect } from 'react'
import { hashFile } from '../utils/hashFile'
import Header from '../components/Header'
import Footer from '../components/Footer'

const API = 'http://localhost:8000/api'

const RESULT_STYLE = {
  match: {
    icon: 'verified_user',
    ring: 'border-secondary bg-secondary-container/10',
    title: 'Verified — Certificate Matches',
    titleColor: 'text-secondary',
  },
  mismatch: {
    icon: 'gpp_bad',
    ring: 'border-error bg-error-container/20',
    title: 'Flagged — Fingerprint Mismatch',
    titleColor: 'text-error',
  },
  not_found: {
    icon: 'search_off',
    ring: 'border-tertiary bg-tertiary-container/10',
    title: 'No Record Found',
    titleColor: 'text-tertiary',
  },
  not_registered: {
    icon: 'pending',
    ring: 'border-tertiary bg-tertiary-container/10',
    title: 'Not Yet Anchored',
    titleColor: 'text-tertiary',
  },
}

/** Parse query params from the hash portion: /#/verify?parcel_id=SL-2940 */
function getHashParams() {
  const hash = window.location.hash  // e.g. "#/verify?parcel_id=SL-2940"
  const qIndex = hash.indexOf('?')
  if (qIndex === -1) return {}
  return Object.fromEntries(new URLSearchParams(hash.slice(qIndex + 1)))
}

export default function VerifyPage() {
  const fileInputRef = useRef(null)

  // Pre-fill parcel ID from URL ?parcel_id= param (set by the email link)
  const [parcelId,      setParcelId]      = useState(() => getHashParams().parcel_id || '')
  const [file,          setFile]          = useState(null)
  const [dragOver,      setDragOver]      = useState(false)
  const [loading,       setLoading]       = useState(false)
  const [error,         setError]         = useState(null)
  const [result,        setResult]        = useState(null)
  const [computedHash,  setComputedHash]  = useState(null)
  const [publicMeta,    setPublicMeta]    = useState(null)  // pre-loaded from /public/

  // When parcel_id is in the URL, fetch the public metadata so the page
  // shows the location + status before the buyer even uploads the file
  useEffect(() => {
    const pid = getHashParams().parcel_id
    if (!pid) return
    setParcelId(pid)
    fetch(`${API}/certificates/${encodeURIComponent(pid)}/public/`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setPublicMeta(data) })
      .catch(() => {})
  }, [])

  const acceptFile = (f) => {
    if (!f) return
    setFile(f)
    setResult(null)
    setError(null)
    setComputedHash(null)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    acceptFile(e.dataTransfer.files?.[0])
  }

  const handleVerify = async (e) => {
    e.preventDefault()
    setError(null)
    setResult(null)

    if (!parcelId.trim()) {
      setError('Enter the parcel ID shown on the certificate (e.g. SL-2940).')
      return
    }
    if (!file) {
      setError('Upload the seller\'s land certificate (PDF or image).')
      return
    }

    setLoading(true)
    try {
      const documentHash = await hashFile(file)
      setComputedHash(documentHash)

      const res = await fetch(`${API}/verify/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parcel_id: parcelId.trim(),
          document_hash: documentHash,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.detail || 'Verification request failed.')
        return
      }
      setResult(data)
    } catch {
      setError('Could not reach the verification service. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  const style = result ? (RESULT_STYLE[result.status] ?? RESULT_STYLE.mismatch) : null

  return (
    <div className="min-h-screen bg-surface-bright text-on-surface flex flex-col">
      <Header />

      <main className="pt-24 pb-16 px-4 md:px-10 max-w-3xl mx-auto w-full flex-1">
        {/* Intro */}
        <div className="mb-10 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-container mb-5 overflow-hidden">
            <img src="/logo.png" alt="DLVS Logo" className="w-14 h-14 object-contain" />
          </div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-tertiary-container/30 text-on-tertiary-container text-label-sm font-label-sm uppercase tracking-widest mb-4">
            <span className="material-symbols-outlined text-sm">shield</span>
            Verify before you buy
          </span>
          <h1 className="text-[32px] leading-[40px] md:text-[40px] md:leading-[48px] font-bold text-primary tracking-tight mb-4">
            Check a land certificate against the Ministry ledger
          </h1>
          <p className="text-body-lg font-body-lg text-on-surface-variant max-w-2xl mx-auto">
            Abel receives Abass&apos;s paper certificate — but paper can be forged. Upload the document here.
            DLVS hashes it and compares the fingerprint to what the Ministry anchored when the title was registered.
            <strong className="text-primary font-medium"> No match means walk away.</strong>
          </p>
        </div>

        {/* Pre-loaded parcel info from email link */}
        {publicMeta && !result && (
          <div className="mb-6 p-4 bg-primary-container/10 border border-primary-container/30 rounded-xl flex items-start gap-3">
            <span className="material-symbols-outlined text-primary mt-0.5">location_on</span>
            <div>
              <p className="text-sm font-bold text-primary">Parcel {publicMeta.parcel_id}</p>
              <p className="text-sm text-on-surface-variant">{publicMeta.location}</p>
              <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-bold uppercase ${
                publicMeta.status === 'verified' ? 'bg-secondary-container/30 text-on-secondary-container'
                : publicMeta.status === 'disputed' ? 'bg-error-container/30 text-on-error-container'
                : 'bg-tertiary-container/30 text-on-tertiary-container'
              }`}>{publicMeta.status}</span>
            </div>
          </div>
        )}

        {/* Upload form */}
        <form onSubmit={handleVerify} className="bg-surface-container-lowest border border-outline-variant/30 rounded-2xl shadow-sm p-6 md:p-8 space-y-6">
          {/* Parcel ID */}
          <div>
            <label htmlFor="parcel-id" className="block text-label-md font-label-md text-on-surface-variant mb-2">
              Parcel ID on certificate
            </label>
            <input
              id="parcel-id"
              type="text"
              value={parcelId}
              onChange={e => setParcelId(e.target.value)}
              placeholder="e.g. SL-2940"
              className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-3 px-4 font-label-md text-label-md text-on-surface outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>

          {/* Drop zone */}
          <div>
            <p className="text-label-md font-label-md text-on-surface-variant mb-2">
              Seller&apos;s certificate (PDF or image)
            </p>
            <div
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && fileInputRef.current?.click()}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
                dragOver
                  ? 'border-secondary bg-secondary-container/10'
                  : 'border-outline-variant hover:border-primary/40 hover:bg-surface-container-low'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                className="hidden"
                onChange={e => acceptFile(e.target.files?.[0])}
              />
              {file ? (
                <div className="flex flex-col items-center gap-2">
                  <span className="material-symbols-outlined text-4xl text-secondary">description</span>
                  <p className="text-body-md font-body-md text-primary font-medium">{file.name}</p>
                  <p className="text-body-sm text-on-surface-variant">{(file.size / 1024).toFixed(1)} KB — click to replace</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <span className="material-symbols-outlined text-5xl text-on-surface-variant/50">upload_file</span>
                  <p className="text-body-md font-body-md text-primary">Drop certificate here or click to browse</p>
                  <p className="text-body-sm text-on-surface-variant">The original file never leaves your device — only its cryptographic fingerprint is sent</p>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-3 p-4 bg-error-container/20 border border-error/30 rounded-xl">
              <span className="material-symbols-outlined text-error">error</span>
              <p className="text-body-sm text-on-error-container">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-on-primary py-4 rounded-xl font-label-md text-label-md flex items-center justify-center gap-2 hover:shadow-xl active:scale-[0.99] transition-all disabled:opacity-60"
          >
            {loading ? (
              <>
                <span className="material-symbols-outlined animate-spin">refresh</span>
                Hashing &amp; comparing…
              </>
            ) : (
              <>
                <span className="material-symbols-outlined">fact_check</span>
                Verify Certificate
              </>
            )}
          </button>
        </form>

        {/* Result */}
        {result && style && (
          <div className={`mt-8 border-2 rounded-2xl p-6 md:p-8 ${style.ring}`}>
            <div className="flex items-start gap-4">
              <div className={`w-14 h-14 rounded-full flex items-center justify-center flex-shrink-0 ${result.verified ? 'bg-secondary/20' : 'bg-error/10'}`}>
                <span className={`material-symbols-outlined text-3xl ${style.titleColor}`} style={result.verified ? { fontVariationSettings: "'FILL' 1" } : {}}>
                  {style.icon}
                </span>
              </div>
              <div className="flex-1">
                <h2 className={`text-headline-md font-headline-md mb-2 ${style.titleColor}`}>{style.title}</h2>
                <p className="text-body-md text-on-surface-variant mb-4">{result.message}</p>

                {(result.owner_name || result.location) && (
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface/60 rounded-xl p-4 border border-outline-variant/20">
                    {result.parcel_id && (
                      <div>
                        <dt className="text-label-sm font-label-sm text-on-surface-variant uppercase">Parcel ID</dt>
                        <dd className="font-label-md text-primary">{result.parcel_id}</dd>
                      </div>
                    )}
                    {result.owner_name && (
                      <div>
                        <dt className="text-label-sm font-label-sm text-on-surface-variant uppercase">Registered owner</dt>
                        <dd className="text-body-sm">{result.owner_name}</dd>
                      </div>
                    )}
                    {result.location && (
                      <div className="sm:col-span-2">
                        <dt className="text-label-sm font-label-sm text-on-surface-variant uppercase">Location</dt>
                        <dd className="text-body-sm">{result.location}</dd>
                      </div>
                    )}
                    {result.parcel_status && (
                      <div>
                        <dt className="text-label-sm font-label-sm text-on-surface-variant uppercase">Registry status</dt>
                        <dd className="text-body-sm capitalize">{result.parcel_status}</dd>
                      </div>
                    )}
                  </dl>
                )}

                {computedHash && (
                  <div className="mt-4 p-3 bg-surface-container rounded-lg border border-outline-variant/30">
                    <p className="text-label-sm font-label-sm text-on-surface-variant uppercase mb-1">Document fingerprint (SHA-256)</p>
                    <p className="font-label-sm text-xs break-all text-on-surface-variant">{computedHash}</p>
                  </div>
                )}

                {result.verified && (
                  <div className="mt-4 space-y-2">
                    {result.ipfs_cid && (
                      <a
                        href={`https://${import.meta.env.VITE_PINATA_GATEWAY || 'gateway.pinata.cloud'}/ipfs/${result.ipfs_cid}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-body-sm text-secondary hover:underline"
                      >
                        <span className="material-symbols-outlined text-sm">open_in_new</span>
                        View original certificate on IPFS
                      </a>
                    )}
                    <p className="text-body-sm text-on-surface-variant">
                      Next step: proceed with sale terms via smart contract escrow once legal due diligence is complete.
                    </p>
                  </div>
                )}
                {!result.verified && result.status === 'mismatch' && (
                  <p className="mt-4 text-body-sm text-error font-medium">
                    Do not proceed with payment until the seller provides a valid Ministry-issued certificate.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* How it works mini */}
        <section className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { phase: 'Phase 1', who: 'Ministry (Admin)', desc: 'When Abass receives his official certificate, the Ministry anchors a fingerprint on the ledger — not the document itself.' },
            { phase: 'Phase 2', who: 'Buyer (You)', desc: 'Before paying the seller, upload their certificate here. A match proves the paper hasn\'t been tampered with.' },
          ].map(({ phase, who, desc }) => (
            <div key={phase} className="p-5 rounded-xl bg-surface-container-low border border-outline-variant/20">
              <p className="text-label-sm font-label-sm text-secondary uppercase tracking-widest mb-1">{phase}</p>
              <p className="text-body-md font-bold text-primary mb-2">{who}</p>
              <p className="text-body-sm text-on-surface-variant">{desc}</p>
            </div>
          ))}
        </section>
      </main>

      <Footer />
    </div>
  )
}
