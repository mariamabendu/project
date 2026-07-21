/**
 * deploy.ts — DLVS deployment script (Hardhat 3 + viem)
 *
 * Steps:
 *   1. Deploy LandRegistry
 *   2. Grant ADMIN_WALLET_ADDRESS the Officer role via setOfficer()
 *   3. Deploy Escrow
 *   4. Write deployments/addresses.json
 *   5. Pin to IPFS via Pinata (optional)
 *
 * Run (with local node running):
 *   npx hardhat run scripts/deploy.ts
 */

import 'dotenv/config'
import {
  createWalletClient,
  createPublicClient,
  http,
  formatEther,
  encodeFunctionData,
  decodeFunctionResult,
  type Abi,
  type Address,
  type Hex,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { hardhat as hardhatChain } from 'viem/chains'
import fs   from 'fs'
import path from 'path'

// ── Wallet setup ──────────────────────────────────────────────────────────────

// Hardhat account #0 private key (publicly known — local dev only)
const DEPLOYER_KEY: Hex =
  (process.env.DEPLOYER_PRIVATE_KEY as Hex | undefined) ??
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'

// MetaMask address to grant Ministry Officer role
const ADMIN_WALLET: Address =
  (process.env.ADMIN_WALLET_ADDRESS as Address | undefined) ??
  '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'

const RPC = 'http://127.0.0.1:8545'

async function main() {
  const account = privateKeyToAccount(DEPLOYER_KEY)

  const publicClient = createPublicClient({
    chain:     hardhatChain,
    transport: http(RPC),
  })

  const walletClient = createWalletClient({
    account,
    chain:     hardhatChain,
    transport: http(RPC),
  })

  const balance = await publicClient.getBalance({ address: account.address })
  console.log('\n🚀 Deploying DLVS contracts')
  console.log('   Deployer :', account.address)
  console.log('   Officer  :', ADMIN_WALLET)
  console.log('   Balance  :', formatEther(balance), 'ETH\n')

  // ── Read compiled artifacts ─────────────────────────────────────────────────
  const artifactsDir = path.join(process.cwd(), 'artifacts', 'contracts')

  function readArtifact(name: string): { abi: Abi; bytecode: Hex } {
    const file = path.join(artifactsDir, `${name}.sol`, `${name}.json`)
    const json = JSON.parse(fs.readFileSync(file, 'utf8'))
    return { abi: json.abi as Abi, bytecode: json.bytecode as Hex }
  }

  const registry = readArtifact('LandRegistry')
  const escrow   = readArtifact('Escrow')

  // ── Helper: deploy a contract ───────────────────────────────────────────────
  async function deploy(artifact: { abi: Abi; bytecode: Hex }, args: readonly unknown[] = []): Promise<Address> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hash = await walletClient.deployContract({
      abi:      artifact.abi,
      bytecode: artifact.bytecode,
      args:     args as any,
      account,
    } as any)
    const receipt = await publicClient.waitForTransactionReceipt({ hash })
    if (!receipt.contractAddress) throw new Error('Deploy failed — no contract address in receipt')
    return receipt.contractAddress
  }

  // ── Helper: call a write function ───────────────────────────────────────────
  async function write(
    contractAddress: Address,
    abi: Abi,
    functionName: string,
    args: unknown[],
  ): Promise<void> {
    const data = encodeFunctionData({ abi, functionName, args })
    const hash = await walletClient.sendTransaction({
      to:      contractAddress,
      data,
      account,
    } as any)
    await publicClient.waitForTransactionReceipt({ hash })
  }

  // ── Helper: call a read function ────────────────────────────────────────────
  async function read(
    contractAddress: Address,
    abi: Abi,
    functionName: string,
    args: unknown[],
  ): Promise<unknown> {
    const data = encodeFunctionData({ abi, functionName, args })
    const result = await publicClient.call({ to: contractAddress, data })
    return decodeFunctionResult({ abi, functionName, data: result.data! })
  }

  // ── 1. Deploy LandRegistry ──────────────────────────────────────────────────
  console.log('📄 Deploying LandRegistry...')
  const registryAddress = await deploy(registry)
  console.log('   ✅ LandRegistry:', registryAddress)

  // ── 2. Grant Officer role ───────────────────────────────────────────────────
  console.log('\n🔑 Granting Officer role to:', ADMIN_WALLET)

  if (ADMIN_WALLET.toLowerCase() !== account.address.toLowerCase()) {
    await write(registryAddress, registry.abi, 'setOfficer', [ADMIN_WALLET, true])
    console.log('   ✅ setOfficer() called for:', ADMIN_WALLET)
  } else {
    console.log('   ✅ Deployer == officer (already set in constructor)')
  }

  // ── Verify on-chain ─────────────────────────────────────────────────────────
  const deployerIsOfficer = await read(registryAddress, registry.abi, 'isOfficer', [account.address])
  const adminIsOfficer    = await read(registryAddress, registry.abi, 'isOfficer', [ADMIN_WALLET])

  console.log(`   Deployer ${account.address.slice(0, 10)}… officer: ${deployerIsOfficer}`)
  console.log(`   Admin    ${ADMIN_WALLET.slice(0, 10)}… officer: ${adminIsOfficer}`)

  if (!adminIsOfficer) throw new Error('❌ Officer role NOT set — aborting.')

  // ── 3. Deploy Escrow ────────────────────────────────────────────────────────
  console.log('\n📄 Deploying Escrow...')
  const escrowAddress = await deploy(escrow, [registryAddress, account.address])
  console.log('   ✅ Escrow:', escrowAddress)

  // ── 4. Write addresses.json ─────────────────────────────────────────────────
  const deployment = {
    network:       'localhost',
    deployedAt:    new Date().toISOString(),
    deployer:      account.address,
    officerWallet: ADMIN_WALLET,
    contracts: {
      LandRegistry: { address: registryAddress },
      Escrow:       { address: escrowAddress },
    },
  }

  const outDir  = path.join(process.cwd(), 'deployments')
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true })
  const outFile = path.join(outDir, 'addresses.json')
  fs.writeFileSync(outFile, JSON.stringify(deployment, null, 2))
  console.log('\n💾 Written to deployments/addresses.json')

  // ── 5. Pin to Pinata (optional) ─────────────────────────────────────────────
  const jwt = process.env.PINATA_JWT
  if (jwt) {
    try {
      console.log('\n📌 Pinning to IPFS...')
      const res = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
        method:  'POST',
        headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          pinataContent:  deployment,
          pinataMetadata: { name: 'dlvs-deploy-localhost.json' },
          pinataOptions:  { cidVersion: 1 },
        }),
      })
      if (res.ok) {
        const data = await res.json() as { IpfsHash: string }
        const gw   = process.env.PINATA_GATEWAY ?? 'gateway.pinata.cloud'
        console.log('   ✅ CID:', data.IpfsHash)
        console.log(`   🌐 https://${gw}/ipfs/${data.IpfsHash}`)
        fs.writeFileSync(outFile, JSON.stringify({ ...deployment, ipfsCid: data.IpfsHash }, null, 2))
      } else {
        console.warn('   ⚠️  Pinata returned', res.status)
      }
    } catch (err) {
      console.warn('   ⚠️  Pinata skipped:', (err as Error).message)
    }
  }

  // ── Summary ─────────────────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════════════════════')
  console.log('  LandRegistry :', registryAddress)
  console.log('  Escrow       :', escrowAddress)
  console.log('  Officer      :', ADMIN_WALLET)
  console.log('══════════════════════════════════════════════════════')
  console.log('\n  ✏️  Copy to frontend/.env:')
  console.log(`  VITE_REGISTRY_ADDRESS=${registryAddress}`)
  console.log('══════════════════════════════════════════════════════\n')
}

main().catch(err => {
  console.error(err)
  process.exitCode = 1
})
