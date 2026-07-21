# DLVS — Digital Land Verification System

> **One trusted issuer. One permanent record. One click to verify.**

DLVS is a blockchain-backed land certificate verification platform for Sierra Leone's Ministry of Lands. The Ministry retains full legal authority and continues issuing physical titles — DLVS adds a tamper-proof cryptographic fingerprint on top so that buyers can confirm a seller's document is authentic before any money changes hands.

---

## The problem it solves

Abass owns land and holds a Ministry-issued certificate. He wants to sell to Bendu. Bendu has no way to know whether the document Abass shows her is genuine, altered, or a photocopy of someone else's title. DLVS closes that gap:

- The Ministry anchors the certificate's SHA-256 hash on-chain at issuance
- Abass shares a verification link with Bendu via WhatsApp
- Bendu uploads the certificate on the public verify page — the system re-hashes it and compares against the ledger
- **Match → safe to proceed. Mismatch → walk away.**

---

## Architecture overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    Ministry of Lands (Admin)                     │
│  Uploads PDF + metadata through the secure ministry portal       │
└───────────────┬──────────────────┬──────────────────┬───────────┘
                │                  │                  │
                ▼                  ▼                  ▼
         ┌──────────┐      ┌──────────────┐   ┌────────────┐
         │  Pinata  │      │ LandRegistry │   │   SQLite   │
         │  (IPFS)  │      │  (Solidity)  │   │  (Django)  │
         │ stores   │      │ stores hash  │   │ stores all │
         │ the PDF  │      │ + CID        │   │ metadata   │
         └──────────┘      └──────────────┘   └────────────┘
                                  │
                    ┌─────────────┴─────────────┐
                    │                           │
                    ▼                           ▼
             ┌─────────────┐           ┌──────────────┐
             │    Owner    │           │    Buyer     │
             │  (Abass)    │           │   (Bendu)    │
             │ Logs in →   │           │ Opens link → │
             │ links wallet│           │ uploads cert │
             │ shares link │           │ gets result  │
             └─────────────┘           └──────────────┘
```

### Three-layer storage

| Layer | What's stored | Why |
|---|---|---|
| **IPFS (Pinata)** | The certificate PDF | Permanent, content-addressed, decentralised |
| **Smart contract** | `document_hash`, `data_hash`, `ipfs_cid`, timestamps | Immutable proof — nobody can quietly change these |
| **SQLite / Django** | All metadata (owner, location, district, area, etc.) | Off-chain for privacy and query performance |

---

## User flows

### 1 — Ministry issues a certificate
1. Admin signs in with MetaMask (wallet must be a registered on-chain officer)
2. Fills the 11-field issuance form and uploads the certificate PDF
3. System hashes the PDF (`document_hash`) and metadata (`data_hash`), pins the PDF to IPFS
4. Admin signs `anchorCertificate()` via MetaMask — both hashes + IPFS CID written on-chain
5. Owner receives a 6-digit passkey via WhatsApp (and email when configured)

### 2 — Owner logs in and links wallet
1. Opens `/#/login` → Certificate Owner tab
2. Enters Parcel ID + passkey
3. On first login, connects MetaMask to become the cryptographically verified on-chain owner
4. Future logins use MetaMask directly — no passkey needed again

### 3 — Seller shares with buyer
1. Opens the Seller Dashboard → certificate details load from the API
2. Clicks **Share Verification Link via WhatsApp** — opens WhatsApp with a pre-filled message containing the verification link and parcel details
3. Buyer receives the link, opens it, and the Verify page pre-fills the Parcel ID automatically

### 4 — Buyer verifies
1. Opens the verification link (e.g. `/#/verify?parcel_id=SL-001`)
2. Uploads the seller's certificate PDF or image
3. DLVS hashes it client-side and compares against the on-chain record
4. **MATCH** → certificate is authentic, shows owner name, location, and a link to the original on IPFS
5. **MISMATCH** → document is forged or altered — do not proceed

---

## Project structure

```
project/
├── backend/
│   └── landapp/
│       ├── landapp/           Django settings, URLs, WSGI
│       └── registry/
│           ├── models.py      LandParcel, OwnerAccount, Verification, Dispute, SmartContractEvent
│           ├── views.py       CRUD ViewSets + KPI stats
│           ├── serializers.py Full + lightweight serializers
│           ├── issuance.py    PDF hash, IPFS pin, passkey generation, WhatsApp/email delivery
│           ├── wallet_auth.py EIP-191 signature verification + on-chain isOfficer() check
│           ├── owner_auth.py  Passkey login + wallet linking for land owners
│           └── urls.py        All API routes
│
├── chain/
│   ├── contracts/
│   │   ├── LandRegistry.sol   Certificate registry — anchor, verify, transfer, liens, disputes
│   │   └── Escrow.sol         Sale escrow — release funds after Ministry confirmation
│   ├── scripts/
│   │   └── deploy.ts          Deploy + grant Officer role + pin deployment to IPFS
│   ├── test/
│   │   ├── LandRegistry.test.ts
│   │   └── Escrow.test.ts
│   └── deployments/
│       └── addresses.json     Generated on deploy
│
└── frontend/
    └── landapp/src/
        ├── App.jsx                  Hash router
        ├── pages/
        │   ├── LandingPage.jsx      Public site — live stats from API
        │   ├── LoginPage.jsx        Unified login (Officer: MetaMask / Owner: passkey)
        │   ├── VerifyPage.jsx       Public certificate verification
        │   ├── AdminDashboard.jsx   Ministry portal — issue, audit, contracts, disputes
        │   └── SellerDashboard.jsx  Owner portal — view cert, link wallet, share with buyer
        ├── components/
        │   ├── Header.jsx           Shared navigation
        │   ├── Footer.jsx           Shared footer
        │   ├── IssueCertificateModal.jsx  Full issuance form + on-chain anchor + WhatsApp share
        │   ├── ShareCertificateModal.jsx  QR code + email sharing for admins
        │   └── CountryDialPicker.jsx      Country code picker (Sierra Leone pinned top)
        ├── context/
        │   └── AuthContext.jsx      JWT auth state + MetaMask login + token refresh
        └── utils/
            ├── hashFile.js          Browser-side SHA-256 (Web Crypto API — file never leaves device)
            ├── pinata.js            IPFS upload and retrieval via Pinata
            └── contract.js          On-chain read helpers (isOfficer check without a library)
```

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS v4 |
| Backend | Django 4.2, Django REST Framework, SimpleJWT |
| Blockchain | Solidity 0.8.28 (EVM: paris), Hardhat 3, viem |
| IPFS storage | Pinata |
| Officer auth | MetaMask EIP-191 signature + `isOfficer()` on-chain check via web3.py |
| Owner auth | 6-digit passkey → link MetaMask wallet |
| Email | Gmail SMTP |
| Database | SQLite (dev) — swap to PostgreSQL for production |

---

## Prerequisites

- Node.js 20+
- Python 3.11+
- MetaMask browser extension

---

## Quick start

### Step 1 — Start the local blockchain

```bash
cd chain
npm install
npx hardhat node
# Prints 20 test accounts. Keep this terminal running.
```

### Step 2 — Compile and deploy contracts

Open a second terminal:

```bash
cd chain
npx hardhat compile
npx hardhat run scripts/deploy.ts
```

Output includes:
```
  LandRegistry : 0x5FbDB2...
  Escrow       : 0xe7f172...
  Officer      : 0xf39Fd6...

  Copy to frontend/.env:
  VITE_REGISTRY_ADDRESS=0x5FbDB2...
```

### Step 3 — Configure environment files

**`chain/.env`**
```env
PINATA_API_KEY=your_key
PINATA_API_SECRET=your_secret
PINATA_JWT=your_jwt
PINATA_GATEWAY=your_gateway.mypinata.cloud
ADMIN_WALLET_ADDRESS=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
```

**`backend/landapp/.env`**
```env
PINATA_JWT=your_jwt
PINATA_GATEWAY=your_gateway.mypinata.cloud
GMAIL_USER=your@gmail.com
GMAIL_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx
FRONTEND_URL=http://localhost:5173
HARDHAT_RPC_URL=http://127.0.0.1:8545
LAND_REGISTRY_ADDRESS=0x5FbDB2...
```

**`frontend/landapp/.env`**
```env
VITE_PINATA_JWT=your_jwt
VITE_PINATA_GATEWAY=your_gateway.mypinata.cloud
VITE_REGISTRY_ADDRESS=0x5FbDB2...
```

### Step 4 — Run the backend

```bash
cd backend
pip install -r requirements.txt

cd landapp
python manage.py makemigrations registry
python manage.py migrate
python manage.py runserver
```

API at `http://localhost:8000/api/`

### Step 5 — Run the frontend

```bash
cd frontend/landapp
npm install
npm run dev
```

App at `http://localhost:5173`

---

## MetaMask setup (local development)

In MetaMask → Settings → Networks → Add manually:

| Field | Value |
|---|---|
| Network name | Hardhat Local |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency | ETH |

Import the default Ministry Officer account:
```
Private key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
Address:     0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
```
> ⚠️ This key is publicly known — local development only. Never use on mainnet.

---

## Authentication model

### Ministry Officer
- Signs in via MetaMask only — no username or password
- Backend recovers the signer address from the EIP-191 signature
- Calls `LandRegistry.isOfficer(address)` on-chain via web3.py
- Issues JWT with `is_officer: true` → redirect to `/admin`
- If `isOfficer()` returns false → 403, access denied

### Certificate Owner (Abass)
- Receives a Parcel ID + 6-digit passkey via WhatsApp when the Ministry issues their certificate
- Signs in at `/#/login` → Certificate Owner tab
- On first login, connects MetaMask to prove wallet ownership
- Future logins use MetaMask directly
- Redirect to `/seller` dashboard

### Buyer (Bendu)
- No account required
- Opens verification link → uploads certificate → gets result instantly

---

## API reference

### Auth endpoints (public)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/auth/wallet/nonce/?address=0x...` | One-time nonce for MetaMask sign-in |
| `POST` | `/api/auth/wallet/verify/` | Verify signature + `isOfficer()` → officer JWT |
| `POST` | `/api/auth/owner/login/` | Parcel ID + passkey → owner JWT |
| `POST` | `/api/auth/owner/link-wallet/` | Attach MetaMask wallet to owner account |
| `POST` | `/api/auth/refresh/` | Refresh access token |

### Certificate endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/certificates/issue/` | Officer | Hash PDF, pin to IPFS, save, generate passkey |
| `POST` | `/api/certificates/<id>/anchor/` | Officer | Confirm on-chain tx hash |
| `POST` | `/api/certificates/<id>/share/` | Officer | Generate QR + verify link, send email |
| `GET` | `/api/certificates/<id>/public/` | Public | Location + status only (no PII) |
| `GET` | `/api/owner/me/` | Owner JWT | Owner's certificate details |
| `POST` | `/api/verify/` | Public | Verify a document hash (buyer check) |

### Registry (all require officer JWT)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/parcels/` | All parcels |
| `GET` | `/api/parcels/stats/` | Dashboard KPIs |
| `GET` | `/api/verifications/` | Verification records |
| `GET` | `/api/disputes/` | Dispute records |
| `GET` | `/api/contracts/` | Smart contract events |

---

## Smart contracts

### LandRegistry.sol

| Function | Access | Description |
|---|---|---|
| `anchorCertificate()` | Officer | Write `document_hash` + `ipfs_cid` for a parcel on-chain |
| `verifyDocumentView()` | Anyone | Static hash check — no gas |
| `verifyDocument()` | Anyone | Hash check + emits `VerificationAttempt` event |
| `updateCertificate()` | Officer | Re-anchor after reissue |
| `transferOwnership()` | Officer | Record a sale. Blocked if disputed or has active lien |
| `addLien()` | Officer | Register financial charge — blocks transfers |
| `releaseLien()` | Lienholder | Clear a lien |
| `fileDispute()` | Anyone | File a dispute with IPFS evidence CID |
| `resolveDispute()` | Officer | Resolve + restore Verified status |
| `setOfficer()` | Owner | Grant / revoke Ministry officer role |
| `isOfficer()` | Public view | Check officer status — used by the backend on every wallet login |

### Escrow.sol

| Function | Access | Description |
|---|---|---|
| `createEscrow()` | Buyer | Lock ETH — validates cert hash, rejects if disputed or lien active |
| `confirmTransfer()` | Officer | Release ETH to seller |
| `refund()` | Buyer | Reclaim ETH if expired, disputed, or lien added |
| `cancelEscrow()` | Authority | Force-cancel and refund buyer |

---

## Issuance form fields

| # | Field | Notes |
|---|---|---|
| 1 | Certificate PDF | Hashed + pinned to IPFS. Never stored in the database. |
| 2 | Instrument / Certificate Number | Physical cert number |
| 3 | Parcel ID | Becomes the owner's login username |
| 4 | Owner Full Name | Legal name |
| 5 | Owner Email | Receives passkey email when configured |
| 6 | Owner WhatsApp | Country picker + number — primary credential delivery channel |
| 7 | District | Sierra Leone district dropdown |
| 8 | Chiefdom / Section | Cascades from District |
| 9 | Locality / Community | Village, town, or street |
| 10 | Area (sqm) | Plot size |
| 11 | Date of Issuance | Date on physical certificate |

**Auto-generated after upload:**
`document_hash` · `data_hash` · `ipfs_cid` · `owner_passkey` · `chain_tx_hash` · `anchor_timestamp`

---

## Running tests

```bash
# Smart contract tests
cd chain
npx hardhat test

# Django
cd backend/landapp
python manage.py test
```

---

## Important notes for each session

The Hardhat local node **wipes all state on restart**. Every new session requires:

```bash
# Terminal 1 — keep running
npx hardhat node

# Terminal 2
npx hardhat run scripts/deploy.ts
# Copy the new VITE_REGISTRY_ADDRESS into frontend/landapp/.env
# Restart the Vite dev server
```

---

## Production checklist

- [ ] Generate a new `SECRET_KEY` and load from env
- [ ] Set `DEBUG=False`, configure `ALLOWED_HOSTS`
- [ ] Replace SQLite with PostgreSQL
- [ ] Serve Django behind Nginx + Gunicorn
- [ ] Deploy contracts to Sepolia testnet — set `RPC_URL` + `DEPLOYER_PRIVATE_KEY`
- [ ] Update `VITE_REGISTRY_ADDRESS` with live contract address
- [ ] Set `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS` for production domain
- [ ] Configure Gmail App Password for credential emails
- [ ] Set `LAND_REGISTRY_ADDRESS` in backend env for on-chain officer checks

---

## Design system

**Institutional Ledger** — government authority meets blockchain transparency.

| Token | Value | Use |
|---|---|---|
| Primary | `#000613` | Headings, nav, primary buttons |
| Secondary | `#006e0c` | Verified states, success |
| Sidebar bg | `#4B5563` | Admin dashboard sidebar |
| Sidebar dark | `#3A3735` | Sidebar CTAs, badges, user card |
| Active indicator | `#a3e635` | Lime — online / officer status dot |

Typography: **Inter** for UI text · **JetBrains Mono** for hashes, parcel IDs, passkeys, and all immutable data fields.

---

## License

MIT
