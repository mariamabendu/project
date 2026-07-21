/**
 * IssueCertificateModal — Full 11-field issuance form
 *
 * Step 1: Fill all fields + upload PDF  → POST /api/certificates/issue/
 * Step 2: MetaMask signs anchorCertificate() on-chain
 * Step 3: Confirm tx + show owner credentials
 */

import { useState, useRef } from 'react'
import CountryDialPicker from './CountryDialPicker'

const API    = 'http://localhost:8000/api'
const STEPS  = ['Certificate Details', 'Sign On-Chain', 'Complete']

// ── Sierra Leone administrative data ────────────────────────────────────────
const SL_DISTRICTS = [
  'Western Area Urban', 'Western Area Rural',
  'Bo', 'Bonthe', 'Moyamba', 'Pujehun',
  'Kenema', 'Kailahun', 'Kono',
  'Bombali', 'Falaba', 'Koinadugu', 'Tonkolili',
  'Kambia', 'Karene', 'Port Loko',
]

const SL_CHIEFDOMS = {
  'Western Area Urban':  ['Central', 'East 1', 'East 2', 'East 3', 'Mountain', 'West 1', 'West 2'],
  'Western Area Rural':  ['Bureh Casseh Lawrence', 'Freetown Peninsula', 'Koya', 'Maforki', 'Rokupe', 'Tombo'],
  'Bo':       ['Badjia', 'Bagbwe', 'Bagbo', 'Banta Mokele', 'Boama', 'Bumpe Ngao', 'Gbo', 'Jaiama Bongor', 'Kakua', 'Komboya', 'Kpanda Kemo', 'Lugbu', 'Niawa Lenga', 'Selenga', 'Tikonko', 'Valunia', 'Wonde'],
  'Bonthe':   ['Bendu Cha', 'Bum', 'Dema', 'Gambia', 'Jong', 'Kpanda Kemo', 'Kwamebai Krim', 'Nongoba Bullom', 'Sittia', 'Sogbeni', 'Yawbeko'],
  'Kenema':   ['Dama', 'Gaura', 'Gorama Mende', 'Jawie', 'Kandu Leppiama', 'Koya', 'Langrama', 'Lower Bambara', 'Malegohun', 'Nomo', 'Nongowa', 'Selenga', 'Small Bo', 'Tunkia', 'Upper Bambara'],
  'Kailahun': ['Dea', 'Jaluahun', 'Jiama Bongor', 'Kallon Mara', 'Kissi Kama', 'Kissi Teng', 'Kissi Tongi', 'Kpeje Bongre', 'Kpeje West', 'Lei', 'Luawa', 'Malema', 'Mandu', 'Njaluahun', 'Penguia', 'Upper Bambara', 'Yawei'],
  'Kono':     ['Gbense', 'Gorama Kono', 'Kamara', 'Lei', 'Nimini North', 'Nimini South', 'Nimiyama', 'Soa', 'Tankoro', 'Toli'],
  'Bombali':  ['Biriwa', 'Bombali Shebora', 'Bombali Simiria', 'Gbanti Kamaranka', 'Gbendembu Ngowahun', 'Kalangba', 'Libeisaygahun', 'Magbaimba Ndowahun', 'Makari Gbanti', 'Paki Masabong', 'Safroko Limba', 'Sanda Loko', 'Sanda Tendaran', 'Sella Limba', 'Tambaka'],
  'Tonkolili': ['Gbonkolenken', 'Kafe Simira', 'Kalansogoia', 'Kunike', 'Kunike Barina', 'Kholifa Mabang', 'Kholifa Rowalla', 'Malal Mara', 'Tane', 'Yoni'],
  'Kambia':   ['Bramaia', 'Gbinleh Dixing', 'Magbema', 'Mambolo', 'Masungbala', 'Samu', 'Tonko Limba'],
  'Port Loko':['Buya Romende', 'Dibia', 'Kaffu Bullom', 'Koya', 'Lokomasama', 'Maforki', 'Maraka', 'Masimera', 'Tane'],
  'Moyamba':  ['Bagruwa', 'Banta Mokele', 'Bumpe', 'Dasse', 'Fakunya', 'Kagboro', 'Kaiyamba', 'Kori', 'Kongbora', 'Kwamabai Krim', 'Long', 'Ribbi', 'Timdale'],
  'Pujehun':  ['Barri', 'Gallinas Peri', 'Jenga', 'Kpaka', 'Malen', 'Makpele', 'Moa', 'Pejeh', 'Panga Krim', 'Soro Gbeima'],
  'Falaba':   ['Diang', 'Kasunko', 'Mongo', 'Neya', 'Nieni', 'Sengbe'],
  'Koinadugu':['Dembelia Sinkunia', 'Folosaba Dembelia', 'Gbawuria', 'Kasunko', 'Neya', 'Nieni', 'Sengbe', 'Sulima'],
  'Karene':   ['Bombali Shebora', 'Gbanti Kamaranka', 'Kalangba', 'Libeisaygahun', 'Magbaimba', 'Makari Gbanti', 'Paki Masabong', 'Sanda Loko', 'Sanda Tendaran'],
}

// ── ABI encoder for anchorCertificate ────────────────────────────────────────
// Signature: anchorCertificate(string,string,address,string,bytes32,string)
// Selector computed with: toFunctionSelector('anchorCertificate(string,string,address,string,bytes32,string)')
const SELECTOR = '0xb534af05'

function padHex(hex, bytes = 32) {
  return hex.replace(/^0x/, '').padStart(bytes * 2, '0')
}
function encodeABIString(str) {
  const bytes = new TextEncoder().encode(str)
  const lenHex = padHex(bytes.length.toString(16))
  let dataHex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
  const rem = bytes.length % 32
  if (rem !== 0) dataHex += '00'.repeat(32 - rem)
  return lenHex + dataHex
}
function buildAnchorCalldata(parcelId, ownerName, ownerAddress, location, certHashHex, ipfsCid) {
  const HEAD = 6 * 32
  const dynStrings = [parcelId, ownerName, null, location, null, ipfsCid]
  const encodedDyn = dynStrings.map(s => s !== null ? encodeABIString(s) : null)
  let offset = HEAD
  const heads = [], tails = []
  for (let i = 0; i < 6; i++) {
    if (i === 2) { heads.push(padHex(ownerAddress.replace(/^0x/, '').toLowerCase())); continue }
    if (i === 4) { heads.push(certHashHex.replace(/^0x/, '').padEnd(64, '0')); continue }
    heads.push(padHex(offset.toString(16)))
    tails.push(encodedDyn[i])
    offset += encodedDyn[i].length / 2
  }
  return SELECTOR + heads.join('') + tails.join('')
}

export default function IssueCertificateModal({ onClose, onSuccess, contractAddress }) {
  const [step,    setStep]    = useState(0)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)

  const fileRef = useRef(null)

  // ── Form state ─────────────────────────────────────────────────────────────
  const [file,              setFile]              = useState(null)
  const [instrumentNumber,  setInstrumentNumber]  = useState('')
  const [parcelId,          setParcelId]          = useState('')
  const [ownerName,         setOwnerName]         = useState('')
  const [ownerEmail,        setOwnerEmail]        = useState('')
  const [ownerWhatsapp,     setOwnerWhatsapp]     = useState('')
  const [dialCode,          setDialCode]          = useState('+232') // Sierra Leone default
  const [district,          setDistrict]          = useState('')
  const [chiefdom,          setChiefdom]          = useState('')
  const [locality,          setLocality]          = useState('')
  const [areaSqm,           setAreaSqm]           = useState('')
  const [dateOfIssuance,    setDateOfIssuance]    = useState('')

  // ── Results ────────────────────────────────────────────────────────────────
  const [issueResult, setIssueResult] = useState(null)
  const [txHash,      setTxHash]      = useState(null)
  const [blockNum,    setBlockNum]    = useState(null)
  const [copied,      setCopied]      = useState(false)

  const chiefdoms = district ? (SL_CHIEFDOMS[district] || []) : []

  // ── Step 0: Submit form ────────────────────────────────────────────────────
  const handleIssue = async (e) => {
    e.preventDefault()
    setError(null)
    if (!file)         return setError('Upload the certificate PDF.')
    if (!parcelId)     return setError('Parcel ID is required.')
    if (!ownerName)    return setError('Owner Full Name is required.')
    if (!district)     return setError('District is required.')

    setLoading(true)
    try {
      const form = new FormData()
      form.append('certificate_file',  file)
      form.append('instrument_number', instrumentNumber.trim())
      form.append('parcel_id',         parcelId.trim())
      form.append('owner_name',        ownerName.trim())
      form.append('owner_email',       ownerEmail.trim())
      form.append('owner_whatsapp',    ownerWhatsapp.trim() ? `${dialCode}${ownerWhatsapp.trim().replace(/^0/, '')}` : '')
      form.append('district',          district)
      form.append('chiefdom',          chiefdom)
      form.append('locality',          locality.trim())
      if (areaSqm)         form.append('area_sqm',         areaSqm)
      if (dateOfIssuance)  form.append('date_of_issuance', dateOfIssuance)

      const token = localStorage.getItem('dlvs_access') || ''
      const res = await fetch(`${API}/certificates/issue/`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${token}` },
        body:    form,
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.detail || 'Issuance failed.')
      }

      const data = await res.json()
      setIssueResult({ ...data, owner_email: ownerEmail.trim(), owner_whatsapp: ownerWhatsapp.trim() ? `${dialCode}${ownerWhatsapp.trim().replace(/^0/, '')}` : '' })
      setStep(1)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // ── Step 1: MetaMask anchor ────────────────────────────────────────────────
  const handleAnchor = async () => {
    setError(null)
    if (!window.ethereum) return setError('MetaMask is not installed.')
    setLoading(true)
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' })
      const from = accounts[0]
      const locationStr = [locality, chiefdom, district].filter(Boolean).join(', ')
      const certHex  = '0x' + issueResult.document_hash.slice(0, 64).padEnd(64, '0')
      const calldata = buildAnchorCalldata(parcelId.trim(), ownerName.trim(), from, locationStr, certHex, issueResult.ipfs_cid || '')

      const txHashResult = await window.ethereum.request({
        method: 'eth_sendTransaction',
        params: [{ from, to: contractAddress, data: calldata }],
      })
      setTxHash(txHashResult)

      let receipt = null
      for (let i = 0; i < 30 && !receipt; i++) {
        await new Promise(r => setTimeout(r, 2000))
        receipt = await window.ethereum.request({ method: 'eth_getTransactionReceipt', params: [txHashResult] })
      }
      const block = receipt ? parseInt(receipt.blockNumber, 16) : null
      setBlockNum(block)

      const token = localStorage.getItem('dlvs_access') || ''
      const confirmRes = await fetch(`${API}/certificates/${parcelId.trim()}/anchor/`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ tx_hash: txHashResult, block_number: block }),
      })
      if (!confirmRes.ok) throw new Error('Anchor confirmation failed.')
      setStep(2)
      // Do NOT call onSuccess here — keep modal open so admin sees credentials + WhatsApp share
    } catch (err) {
      setError(err?.code === 4001 ? 'Transaction rejected in MetaMask.' : err.message)
    } finally {
      setLoading(false)
    }
  }

  const copyLink = () => {
    navigator.clipboard.writeText(issueResult?.verify_link || '').catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-surface-container-lowest w-full max-w-2xl rounded-2xl shadow-2xl border border-outline-variant/30 overflow-hidden">

        {/* Header */}
        <div className="bg-primary px-6 py-5 flex items-center justify-between">
          <div>
            <h2 className="text-on-primary font-bold text-xl">Issue Land Certificate</h2>
            <p className="text-on-primary/60 text-sm mt-0.5">Ministry of Lands — Phase 1 Issuance</p>
          </div>
          <button onClick={onClose} className="text-on-primary/60 hover:text-on-primary p-1"><span className="material-symbols-outlined">close</span></button>
        </div>

        {/* Step indicators */}
        <div className="flex border-b border-outline-variant/30">
          {STEPS.map((label, i) => (
            <div key={label} className={`flex-1 py-3 text-center text-xs font-medium ${
              i === step ? 'text-primary border-b-2 border-primary bg-primary-container/10'
              : i < step  ? 'text-secondary' : 'text-on-surface-variant/50'
            }`}>
              <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs mr-1 ${
                i < step ? 'bg-secondary text-on-secondary'
                : i === step ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface-variant'
              }`}>{i < step ? '✓' : i + 1}</span>{label}
            </div>
          ))}
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="flex items-start gap-3 p-3 mb-4 bg-error-container/20 border border-error/30 rounded-xl">
              <span className="material-symbols-outlined text-error text-xl flex-shrink-0">error</span>
              <p className="text-sm text-on-error-container">{error}</p>
            </div>
          )}

          {/* ── STEP 0: Form ── */}
          {step === 0 && (
            <form onSubmit={handleIssue} className="space-y-5">

              {/* PDF upload */}
              <div>
                <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-2">1. Certificate PDF *</p>
                <div onClick={() => fileRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${file ? 'border-secondary bg-secondary-container/10' : 'border-outline-variant hover:border-primary/40'}`}>
                  <input ref={fileRef} type="file" accept=".pdf,image/*" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} />
                  {file ? (
                    <div className="flex items-center justify-center gap-3">
                      <span className="material-symbols-outlined text-secondary text-2xl">description</span>
                      <div className="text-left"><p className="text-sm font-semibold text-primary">{file.name}</p><p className="text-xs text-on-surface-variant">{(file.size/1024).toFixed(1)} KB</p></div>
                    </div>
                  ) : (
                    <><span className="material-symbols-outlined text-3xl text-on-surface-variant/40">upload_file</span><p className="text-sm text-on-surface-variant mt-1">Click to select certificate PDF</p></>
                  )}
                </div>
              </div>

              {/* Section: Certificate info */}
              <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider pt-2">Certificate Information</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field id="inst" label="2. Instrument / Certificate Number" value={instrumentNumber} set={setInstrumentNumber} ph="e.g. INS-2024-001" />
                <Field id="pid"  label="3. Parcel ID *" value={parcelId} set={setParcelId} ph="e.g. SL-2940" mono />
              </div>

              {/* Section: Owner info */}
              <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider pt-2">Owner Information</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field id="own"  label="4. Owner Full Name *" value={ownerName}    set={setOwnerName}    ph="Legal name as on certificate" />
                <Field id="eml"  label="5. Owner Email"       value={ownerEmail}   set={setOwnerEmail}   ph="For login credentials email" type="email" />
                {/* 6. WhatsApp — country code + number */}
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">6. Owner WhatsApp <span className="text-on-surface-variant/50">(notifications)</span></label>
                  <div className="flex gap-2">
                    <CountryDialPicker value={dialCode} onChange={setDialCode} />
                    <input
                      type="tel"
                      value={ownerWhatsapp}
                      onChange={e => setOwnerWhatsapp(e.target.value.replace(/[^\d\s\-]/g, ''))}
                      placeholder="76 123 456"
                      className="flex-1 bg-surface-container-low border border-outline-variant rounded-xl py-2.5 px-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    />
                  </div>
                  <p className="text-xs text-on-surface-variant/60 mt-1">
                    Stored as: {dialCode}{ownerWhatsapp ? ownerWhatsapp.trim().replace(/^0/, '') : 'XXXXXXX'}
                  </p>
                </div>
              </div>

              {/* Section: Location */}
              <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider pt-2">Location</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* 7. District */}
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">7. District *</label>
                  <select value={district} onChange={e => { setDistrict(e.target.value); setChiefdom('') }}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-2.5 px-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all">
                    <option value="">Select district…</option>
                    {SL_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                {/* 8. Chiefdom */}
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">8. Chiefdom / Section</label>
                  <select value={chiefdom} onChange={e => setChiefdom(e.target.value)} disabled={!district}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-2.5 px-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all disabled:opacity-50">
                    <option value="">Select chiefdom…</option>
                    {chiefdoms.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                {/* 9. Locality */}
                <Field id="loc" label="9. Locality / Community" value={locality} set={setLocality} ph="Village, town or street" />
              </div>

              {/* Section: Details */}
              <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider pt-2">Parcel Details</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field id="area" label="10. Area (sqm)" value={areaSqm} set={setAreaSqm} ph="e.g. 450.00" type="number" />
                <div>
                  <label htmlFor="doi" className="block text-xs font-medium text-on-surface-variant mb-1">11. Date of Issuance</label>
                  <input id="doi" type="date" value={dateOfIssuance} onChange={e => setDateOfIssuance(e.target.value)}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-xl py-2.5 px-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all" />
                </div>
              </div>

              <button type="submit" disabled={loading}
                className="w-full bg-primary text-on-primary py-3.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:shadow-lg active:scale-[0.98] transition-all disabled:opacity-60 mt-2">
                {loading ? <><span className="material-symbols-outlined animate-spin">refresh</span>Uploading &amp; hashing…</>
                         : <><span className="material-symbols-outlined">cloud_upload</span>Upload to IPFS &amp; Hash</>}
              </button>
            </form>
          )}

          {/* ── STEP 1: Anchor ── */}
          {step === 1 && issueResult && (
            <div className="space-y-4">

              {/* System-generated values */}
              <div className="rounded-xl border border-outline-variant/20 overflow-hidden">
                <div className="px-4 py-3 bg-surface-container-low border-b border-outline-variant/20">
                  <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-widest">System-Generated Values</p>
                </div>
                <div className="divide-y divide-outline-variant/10">
                  {[
                    { label: 'Document Hash (SHA-256)', value: issueResult.document_hash },
                    { label: 'Metadata Hash',           value: issueResult.data_hash },
                    { label: 'IPFS CID',                value: issueResult.ipfs_cid || '(Pinata not configured)' },
                    { label: 'Status',                  value: 'Pending Owner Wallet Link', mono: false },
                  ].map(({ label, value, mono = true }) => (
                    <div key={label} className="px-4 py-3">
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider mb-1">{label}</p>
                      <p className={`text-xs break-all text-primary ${mono ? 'font-mono' : 'font-semibold'}`}>{value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Anchor section */}
              <div className="rounded-xl border border-primary-container/40 overflow-hidden">
                <div className="px-4 py-3 bg-primary-container/10 border-b border-primary-container/30">
                  <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-widest">Anchor on Blockchain</p>
                </div>
                <div className="px-4 py-4 space-y-4">
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    Sign with your <strong className="text-primary">Ministry Admin wallet</strong> to write this certificate&apos;s fingerprint permanently on-chain.
                  </p>

                  {/* Important separation note */}
                  <div className="flex items-start gap-2 p-3 bg-tertiary-container/15 border border-tertiary/20 rounded-xl">
                    <span className="material-symbols-outlined text-tertiary text-base flex-shrink-0 mt-0.5">info</span>
                    <p className="text-xs text-on-surface-variant">
                      This does <strong className="text-primary">NOT</strong> set the land owner&apos;s wallet. The Owner Wallet Address stays empty until the owner verifies their identity and connects MetaMask themselves.
                    </p>
                  </div>

                  {/* Connected wallet display */}
                  <WalletDisplay />

                  {!contractAddress && (
                    <div className="p-3 bg-error-container/10 border border-error/20 rounded-xl">
                      <p className="text-xs text-error">Contract address not set. Add <code className="font-mono">VITE_REGISTRY_ADDRESS</code> to <code className="font-mono">.env</code>.</p>
                    </div>
                  )}

                  <button onClick={handleAnchor} disabled={loading || !contractAddress}
                    className="w-full bg-primary text-on-primary py-3.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:shadow-lg active:scale-[0.98] transition-all disabled:opacity-60">
                    {loading
                      ? <><span className="material-symbols-outlined animate-spin">refresh</span>Waiting for MetaMask…</>
                      : <><span className="material-symbols-outlined">account_balance_wallet</span>Sign &amp; Anchor with MetaMask</>}
                  </button>
                </div>
              </div>

              {/* Owner notification preview */}
              <div className="rounded-xl border border-outline-variant/20 overflow-hidden">
                <div className="px-4 py-3 bg-surface-container-low border-b border-outline-variant/20">
                  <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-widest">Owner Notification</p>
                </div>
                <div className="px-4 py-4 space-y-3">
                  <p className="text-xs text-on-surface-variant">
                    Once anchored, a temporary access code will be sent to the owner:
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-sm text-on-surface-variant">email</span>
                        <span className="text-xs text-on-surface-variant">Email</span>
                      </div>
                      {issueResult.owner_email ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-primary">{issueResult.owner_email}</span>
                          <span className="material-symbols-outlined text-secondary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      ) : (
                        <span className="text-xs text-on-surface-variant/50 italic">Not provided</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-sm text-on-surface-variant">chat</span>
                        <span className="text-xs text-on-surface-variant">WhatsApp</span>
                      </div>
                      {issueResult.owner_whatsapp ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-primary">{issueResult.owner_whatsapp.replace(/(\+\d{3})\d+(\d{3})/, '$1 xx xxx $2')}</span>
                          <span className="material-symbols-outlined text-secondary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      ) : (
                        <span className="text-xs text-on-surface-variant/50 italic">Not provided</span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-on-surface-variant/60 pt-1 border-t border-outline-variant/20">
                    The owner will use this code to log in, then be prompted to connect their own MetaMask before their wallet address is recorded.
                  </p>
                </div>
              </div>

              {/* Skip */}
            </div>
          )}

          {/* ── STEP 2: Complete ── */}
          {step === 2 && issueResult && (
            <div className="space-y-4">

              {/* ✅ Confirmation banner */}
              <div className="flex items-center gap-4 p-4 bg-secondary-container/15 border border-secondary/20 rounded-2xl">
                <div className="w-12 h-12 bg-secondary/20 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-3xl text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
                </div>
                <div>
                  <p className="font-bold text-primary">Certificate anchored on-chain ✓</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    {txHash
                      ? `Block #${blockNum?.toLocaleString()} · Tx ${txHash.slice(0,10)}…${txHash.slice(-6)}`
                      : 'Saved to database'}
                  </p>
                </div>
              </div>

              {/* 🔑 Credentials — prominent, shown once */}
              <div className="rounded-xl border-2 border-primary/20 overflow-hidden">
                <div className="bg-primary/5 px-4 py-3 flex items-center gap-2 border-b border-primary/10">
                  <span className="material-symbols-outlined text-primary text-base">key</span>
                  <p className="text-sm font-bold text-primary">Owner Login Credentials</p>
                  <span className="ml-auto text-xs text-error font-semibold bg-error-container/30 px-2 py-0.5 rounded-full">Share now — shown once</span>
                </div>
                <div className="p-4 grid grid-cols-2 gap-3">
                  <div className="bg-surface-container rounded-xl p-3 text-center">
                    <p className="text-[10px] text-on-surface-variant uppercase tracking-wider mb-2">Username (Parcel ID)</p>
                    <p className="font-mono text-base font-bold text-primary">{issueResult.owner_username}</p>
                  </div>
                  <div className="bg-surface-container rounded-xl p-3 text-center">
                    <p className="text-[10px] text-on-surface-variant uppercase tracking-wider mb-2">One-Time Passkey</p>
                    <p className="font-mono text-3xl font-bold text-primary tracking-[.3em]">{issueResult.owner_passkey}</p>
                  </div>
                </div>
                <div className="px-4 pb-3 border-t border-outline-variant/10 pt-3">
                  <p className="text-xs text-on-surface-variant text-center">
                    {issueResult.credentials_sent
                      ? '✅ Also emailed to the owner'
                      : '⚠️ No email — use WhatsApp below to deliver credentials'}
                  </p>
                </div>
              </div>

              {/* 📲 WhatsApp — primary delivery action */}
              <a
                href={(() => {
                  const num = (issueResult.owner_whatsapp || '').replace(/\D/g, '')
                  const loc = [locality, chiefdom, district].filter(Boolean).join(', ')
                  const loginUrl = `${window.location.origin}/#/login`
                  const msg = [
                    '🏡 *DLVS — Land Certificate Registered*',
                    '',
                    `Dear *${ownerName.trim()}*,`,
                    'Your land certificate has been officially registered on the DLVS blockchain ledger by the Ministry of Lands.',
                    '',
                    '🔑 *Your Login Credentials*',
                    `Username (Parcel ID): *${issueResult.owner_username}*`,
                    `One-Time Passkey: *${issueResult.owner_passkey}*`,
                    '',
                    '📋 *Certificate Details*',
                    `Parcel ID: ${parcelId.trim()}`,
                    loc ? `Location: ${loc}` : null,
                    txHash ? `On-chain Tx: ${txHash.slice(0,16)}…` : null,
                    '',
                    '✅ *Verify this certificate:*',
                    issueResult.verify_link,
                    '',
                    `🔗 *Login to your certificate portal:*`,
                    loginUrl,
                    '',
                    '⚠️ _Keep your passkey private. You will be asked to connect your MetaMask wallet on first login to take full ownership._',
                    '',
                    '_Ministry of Lands — Digital Land Verification System_',
                  ].filter(l => l !== null).join('\n')
                  const encoded = encodeURIComponent(msg)
                  return num ? `https://wa.me/${num}?text=${encoded}` : `https://wa.me/?text=${encoded}`
                })()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-3 bg-[#25D366] hover:bg-[#20ba58] active:scale-[0.98] text-white py-4 rounded-xl text-sm font-bold transition-all shadow-sm"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                {issueResult.owner_whatsapp
                  ? `Send credentials to owner via WhatsApp`
                  : 'Share via WhatsApp (pick contact)'}
              </a>

              {/* Secondary actions */}
              <div className="flex gap-2">
                <button onClick={copyLink}
                  className="flex-1 flex items-center justify-center gap-2 border border-outline-variant text-on-surface-variant py-2.5 rounded-xl text-sm font-semibold hover:bg-surface-container-high transition-all">
                  <span className="material-symbols-outlined text-sm">{copied ? 'check' : 'content_copy'}</span>
                  {copied ? 'Copied!' : 'Copy verify link'}
                </button>
                <button onClick={() => { if (onSuccess) onSuccess(); onClose() }}
                  className="flex-1 bg-primary text-on-primary py-2.5 rounded-xl text-sm font-semibold hover:shadow-md active:scale-95 transition-all">
                  Done
                </button>
              </div>

            </div>
          )}

        </div>
      </div>
    </div>
  )
}

// ── Reusable text field ───────────────────────────────────────────────────────
function Field({ id, label, value, set, ph, type = 'text', mono = false }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-on-surface-variant mb-1">{label}</label>
      <input id={id} type={type} value={value} placeholder={ph}
        onChange={e => set(e.target.value)}
        className={`w-full bg-surface-container-low border border-outline-variant rounded-xl py-2.5 px-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all ${mono ? 'font-mono' : ''}`} />
    </div>
  )
}

// ── Connected wallet display ──────────────────────────────────────────────────
function WalletDisplay() {
  const [address, setAddress] = useState(null)

  useState(() => {
    if (!window.ethereum) return
    window.ethereum.request({ method: 'eth_accounts' })
      .then(accs => { if (accs[0]) setAddress(accs[0]) })
      .catch(() => {})
  })

  if (!address) return null

  const short = `${address.slice(0, 6)}...${address.slice(-4)}`

  return (
    <div className="flex items-center justify-between px-3 py-2.5 bg-surface-container rounded-xl border border-outline-variant/30">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-secondary flex-shrink-0" />
        <span className="text-xs text-on-surface-variant">Admin/Signing Wallet</span>
      </div>
      <span className="font-mono text-xs text-primary font-semibold">{short} <span className="text-on-surface-variant/50">(connected)</span></span>
    </div>
  )
}
