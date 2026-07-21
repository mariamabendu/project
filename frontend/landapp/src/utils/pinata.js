/**
 * pinata.js — IPFS upload / retrieval via Pinata
 *
 * Uses the VITE_PINATA_JWT and VITE_PINATA_GATEWAY env vars.
 * Only the JWT is sent in Authorization headers — the API secret
 * stays server-side (chain/.env) and is never exposed to the browser.
 *
 * Usage:
 *   import { uploadFile, uploadJSON, gatewayUrl } from '../utils/pinata'
 *
 *   // Upload a File object (e.g. dispute evidence)
 *   const { cid } = await uploadFile(file, 'dispute-evidence.pdf')
 *
 *   // Upload a plain JSON object (e.g. parcel metadata)
 *   const { cid } = await uploadJSON({ parcelId: 'SL-2940', owner: 'Abass' })
 *
 *   // Build a public gateway URL from a CID
 *   const url = gatewayUrl(cid)
 */

const JWT     = import.meta.env.VITE_PINATA_JWT
const GATEWAY = import.meta.env.VITE_PINATA_GATEWAY

if (!JWT)     console.warn('[pinata] VITE_PINATA_JWT is not set — uploads will fail')
if (!GATEWAY) console.warn('[pinata] VITE_PINATA_GATEWAY is not set — gateway URLs will be broken')

const PINATA_API = 'https://api.pinata.cloud'

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Build a public gateway URL from an IPFS CID. */
export function gatewayUrl(cid) {
  if (!cid) return null
  return `https://${GATEWAY}/ipfs/${cid}`
}

// ── Upload a File (binary) ────────────────────────────────────────────────────

/**
 * Upload a File or Blob to Pinata.
 * @param {File|Blob} file        - The file to pin
 * @param {string}    [name]      - Optional display name stored in Pinata metadata
 * @param {object}    [keyValues] - Optional key/value metadata pairs
 * @returns {{ cid: string, url: string }}
 */
export async function uploadFile(file, name, keyValues = {}) {
  const form = new FormData()
  form.append('file', file)

  const metadata = JSON.stringify({
    name: name ?? (file instanceof File ? file.name : 'upload'),
    keyvalues: { app: 'dlvs', ...keyValues },
  })
  form.append('pinataMetadata', metadata)

  const options = JSON.stringify({ cidVersion: 1 })
  form.append('pinataOptions', options)

  const res = await fetch(`${PINATA_API}/pinning/pinFileToIPFS`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${JWT}` },
    body: form,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error?.details ?? `Pinata upload failed: ${res.status}`)
  }

  const data = await res.json()
  const cid  = data.IpfsHash
  return { cid, url: gatewayUrl(cid) }
}

// ── Upload JSON metadata ──────────────────────────────────────────────────────

/**
 * Pin a plain JSON object to IPFS via Pinata.
 * @param {object} json      - Serialisable object to pin
 * @param {string} [name]    - Optional display name
 * @returns {{ cid: string, url: string }}
 */
export async function uploadJSON(json, name = 'metadata.json') {
  const res = await fetch(`${PINATA_API}/pinning/pinJSONToIPFS`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${JWT}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pinataContent: json,
      pinataMetadata: { name, keyvalues: { app: 'dlvs' } },
      pinataOptions: { cidVersion: 1 },
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error?.details ?? `Pinata JSON upload failed: ${res.status}`)
  }

  const data = await res.json()
  const cid  = data.IpfsHash
  return { cid, url: gatewayUrl(cid) }
}

// ── List pinned files ─────────────────────────────────────────────────────────

/**
 * List files pinned under this API key (optionally filter by metadata name).
 * @param {string} [nameFilter]
 * @returns {Array}
 */
export async function listPinned(nameFilter) {
  const params = new URLSearchParams({ status: 'pinned', pageLimit: '50' })
  if (nameFilter) params.set('metadata[name]', nameFilter)

  const res = await fetch(`${PINATA_API}/data/pinList?${params}`, {
    headers: { Authorization: `Bearer ${JWT}` },
  })

  if (!res.ok) throw new Error(`Pinata list failed: ${res.status}`)
  const data = await res.json()
  return data.rows ?? []
}
