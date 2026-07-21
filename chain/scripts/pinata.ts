/**
 * pinata.ts — server-side Pinata helper for deploy scripts and tests.
 *
 * Reads credentials from .env (loaded by Hardhat via dotenv).
 * Uses the full API key + secret pair (not exposed to the browser).
 */

// env is loaded by Hardhat at runtime — no dotenv import needed

const API_KEY    = process.env.PINATA_API_KEY    ?? ''
const API_SECRET = process.env.PINATA_API_SECRET ?? ''
const JWT        = process.env.PINATA_JWT        ?? ''
const GATEWAY    = process.env.PINATA_GATEWAY    ?? ''

export const PINATA_GATEWAY = GATEWAY

/** Build a public gateway URL from a CID. */
export function gatewayUrl(cid: string): string {
  return `https://${GATEWAY}/ipfs/${cid}`
}

/** Pin a JSON object and return its CID. */
export async function pinJSON(
  content: Record<string, unknown>,
  name = 'dlvs-metadata.json',
): Promise<{ cid: string; url: string }> {
  const res = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
    method: 'POST',
    headers: {
      Authorization:  `Bearer ${JWT}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pinataContent:  content,
      pinataMetadata: { name, keyvalues: { app: 'dlvs' } },
      pinataOptions:  { cidVersion: 1 },
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as Record<string, unknown>
    throw new Error(`Pinata pinJSON failed (${res.status}): ${JSON.stringify(err)}`)
  }

  const data = await res.json() as { IpfsHash: string }
  const cid  = data.IpfsHash
  return { cid, url: gatewayUrl(cid) }
}

/** Test the connection — returns account info. */
export async function testConnection(): Promise<void> {
  const res = await fetch('https://api.pinata.cloud/data/testAuthentication', {
    headers: { Authorization: `Bearer ${JWT}` },
  })
  if (!res.ok) throw new Error(`Pinata auth failed: ${res.status}`)
  const data = await res.json() as { message: string }
  console.log('✅ Pinata connected:', data.message)
}
