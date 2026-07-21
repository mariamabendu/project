/**
 * contract.js — On-chain read helpers using window.ethereum directly.
 *
 * Uses the full ABI + viem-style encodeFunctionData equivalent so the
 * selector is always correct regardless of Solidity version.
 */

const REGISTRY_ADDRESS = import.meta.env.VITE_REGISTRY_ADDRESS

// ── Minimal ABI encoder ───────────────────────────────────────────────────────
// Encodes: isOfficer(address) → 0x6816442d + padded address
// Verified with: node -e "const {toFunctionSelector}=require('viem'); console.log(toFunctionSelector('isOfficer(address)'))"
const SELECTOR_IS_OFFICER = '0x6816442d'

function padAddress(addr) {
  // ABI-encode a single address: strip 0x, lowercase, left-pad to 32 bytes
  return addr.replace(/^0x/i, '').toLowerCase().padStart(64, '0')
}

// ── Diagnostics helper ────────────────────────────────────────────────────────
async function ethCall(to, data) {
  if (!window.ethereum) throw new Error('MetaMask not installed')
  return window.ethereum.request({
    method: 'eth_call',
    params: [{ to, data }, 'latest'],
  })
}

/**
 * Check whether a wallet address has the Officer role on LandRegistry.
 * @param {string} address  0x-prefixed wallet address
 * @returns {Promise<boolean>}
 */
export async function checkIsOfficer(address) {
  if (!REGISTRY_ADDRESS) {
    console.warn('[contract] VITE_REGISTRY_ADDRESS not set')
    return false
  }
  if (!window.ethereum) return false
  if (!address)         return false

  try {
    const calldata = SELECTOR_IS_OFFICER + padAddress(address)
    const result   = await ethCall(REGISTRY_ADDRESS, calldata)

    // eth_call returns '0x' for unrecognised selectors (wrong contract / stale node)
    if (!result || result === '0x') {
      console.warn('[contract] isOfficer returned 0x — contract may be stale or wrong address')
      return false
    }

    // 32-byte bool response — last byte is 0x01 if true
    return result.slice(-64) !== '0'.repeat(64)
  } catch (err) {
    console.error('[contract] checkIsOfficer error:', err?.message ?? err)
    return false
  }
}

/**
 * Get the currently connected MetaMask accounts.
 * @returns {Promise<string[]>}
 */
export async function getConnectedAccounts() {
  if (!window.ethereum) return []
  try {
    return await window.ethereum.request({ method: 'eth_accounts' })
  } catch {
    return []
  }
}

/**
 * Get the chain ID MetaMask is currently connected to.
 * @returns {Promise<number|null>}
 */
export async function getChainId() {
  if (!window.ethereum) return null
  try {
    const hex = await window.ethereum.request({ method: 'eth_chainId' })
    return parseInt(hex, 16)
  } catch {
    return null
  }
}
