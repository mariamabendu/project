# DLVS — Digital Land Verification System

> **"Verify before you buy."**
> A blockchain trust layer on top of the Ministry of Lands — not a replacement registry.

Physical land certificates are still issued by the Ministry of Lands. DLVS adds a tamper-proof cryptographic fingerprint so that buyers can confirm a seller's document is authentic before any money changes hands.

---

## How it works

| Phase | Who | What happens |
|---|---|---|
| **Phase 1** | Ministry Officer | Uploads a SHA-256 fingerprint of the newly issued certificate to the blockchain (`anchorCertificate`) |
| **Phase 2** | Buyer | Uploads the seller's certificate to the Verify page — DLVS hashes it client-side and checks it against the ledger |
| **Match** | — | Certificate is authentic. Proceed with due diligence and optional smart-contract escrow |
| **Mismatch** | — | Document is forged, altered, or outdated. Walk away |

---

## Project structure

```
project/
├── backend/          Django REST API
│   └── landapp/
│       ├── landapp/  Django project settings & URLs
│       └── registry/ Core app — models, views, serializers, wallet auth
│
├── chain/            Hardhat smart contracts
│   ├── contracts/
│   │   ├── LandRegistry.sol   On-chain certificate registry
│   │   └── Escrow.sol         Sale payment escrow
│   ├── scripts/
│   │   └── deploy.ts          Deployment script
│   └── test/                  Contract test suite
│
├── frontend/         React + Vite web app
│   └── landapp/
│       └── src/
│           ├── pages/
│           │   ├── LandingPage.jsx    Public marketing page
│           │   ├── LoginPage.jsx      Ministry portal login (password + MetaMask)
│           │   ├── VerifyPage.jsx     Public certificate verification
│           │   └── AdminDashboard.jsx Protected Ministry dashboard
│           ├── context/
│           │   └── AuthContext.jsx    JWT + MetaMask auth state
│           ├── components/
│           │   ├── Header.jsx         Shared navigation bar
│           │   └── Footer.jsx         Shared footer
│           └── utils/
│               ├── hashFile.js        Client-side SHA-256 file hashing
│               └── pinata.js          IPFS upload/retrieval via Pinata
│
└── resources/        Design references and mockups
```

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4 |
| Backend | Django 4.2, Django REST Framework, SimpleJWT |
| Blockchain | Solidity 0.8.28, Hardhat 3, viem |
| Storage | Pinata (IPFS) for certificate and evidence files |
| Auth | JWT (username/password) + MetaMask EIP-191 wallet sign-in |
| Database | SQLite (dev) — swap to PostgreSQL for production |

---

## Prerequisites

- **Node.js** 20+
- **Python** 3.11+
- **MetaMask** browser extension (for wallet auth)

---

## Quick start

### 1 — Backend

```bash
cd backend
pip install -r requirements.txt

cd landapp
python manage.py migrate
python manage.py createsuperuser   # Ministry admin account
python seed_data.py                # Optional: load sample parcels
python manage.py runserver
```

API available at `http://localhost:8000/api/`

### 2 — Frontend

```bash
cd frontend/landapp
npm install
npm run dev
```

App available at `http://localhost:5173`

### 3 — Smart contracts (local node)

**Terminal A — start local blockchain node:**
```bash
cd chain
npm install
npx hardhat node
```

**Terminal B — compile and deploy:**
```bash
cd chain
npx hardhat compile
npx hardhat run scripts/deploy.ts
```

Deployed addresses are written to `chain/deployments/addresses.json`.

---

## API reference

All protected endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login/` | Public | Username + password → JWT pair |
| POST | `/api/auth/refresh/` | Public | Refresh access token |
| GET | `/api/auth/wallet/nonce/?address=0x...` | Public | Get sign-in nonce for MetaMask |
| POST | `/api/auth/wallet/verify/` | Public | Verify MetaMask signature → JWT pair |
| GET | `/api/parcels/` | Protected | List all land parcels |
| POST | `/api/parcels/` | Protected | Register a new parcel |
| GET | `/api/parcels/{id}/` | Protected | Parcel detail with history |
| GET | `/api/parcels/stats/` | Protected | Dashboard KPI aggregates |
| POST | `/api/verify/` | Public | Verify a certificate hash (Phase 2) |
| GET | `/api/verifications/` | Protected | List verification records |
| GET | `/api/disputes/` | Protected | List disputes |
| GET | `/api/contracts/` | Protected | List smart contract events |
| GET | `/admin/` | Staff | Django admin panel |

---

## Smart contracts

### `LandRegistry.sol`

The on-chain source of truth for certificate fingerprints.

| Function | Access | Description |
|---|---|---|
| `anchorCertificate()` | Officer | Phase 1 — pin a certificate SHA-256 hash to a parcel ID |
| `verifyDocumentView()` | Anyone | Phase 2 — check a hash against the ledger (no gas) |
| `transferOwnership()` | Officer | Record a sale and anchor the new certificate |
| `addLien()` | Officer | Register a financial charge (blocks transfers) |
| `releaseLien()` | Lienholder | Clear a lien |
| `fileDispute()` | Anyone | File a dispute with IPFS evidence CID |
| `resolveDispute()` | Officer | Resolve a dispute |
| `setOfficer()` | Owner | Grant/revoke Ministry officer role |

### `Escrow.sol`

Locks buyer ETH until a Ministry officer confirms the transfer.

| Function | Access | Description |
|---|---|---|
| `createEscrow()` | Buyer | Lock ETH — validates cert hash, no liens, not disputed |
| `confirmTransfer()` | Officer | Release ETH to seller |
| `refund()` | Buyer | Reclaim ETH if expired, disputed, or lien added |
| `cancelEscrow()` | Authority | Force-cancel and refund buyer |

---

## Add MetaMask to your local node

1. Open MetaMask → Settings → Networks → Add network manually
2. Fill in:

| Field | Value |
|---|---|
| Network name | Hardhat Local |
| RPC URL | http://127.0.0.1:8545 |
| Chain ID | 31337 |
| Currency symbol | ETH |

3. Import test account (Account #0, has 10 000 ETH on the local node):
   ```
   Private key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
   ```
   > ⚠️ This key is publicly known — never use it on mainnet.

---

## Environment variables

### `backend/landapp/` — no `.env` file needed in dev (SQLite + DEBUG=True)
For production, set these in your environment:

```
SECRET_KEY=
DEBUG=False
ALLOWED_HOSTS=
DATABASE_URL=
```

### `chain/.env`

```
PINATA_API_KEY=
PINATA_API_SECRET=
PINATA_JWT=
PINATA_GATEWAY=
DEPLOYER_PRIVATE_KEY=   # for live network deployments
RPC_URL=                # Alchemy / Infura endpoint
```

### `frontend/landapp/.env`

```
VITE_PINATA_JWT=
VITE_PINATA_GATEWAY=
```

---

## Running tests

```bash
# Smart contract tests
cd chain
npx hardhat test

# Django (add tests as the project grows)
cd backend/landapp
python manage.py test
```

---

## Design system

The UI uses the **Institutional Ledger** design language:

- **Deep Navy** (`#000613`) — primary actions, headings, navigation
- **Forest Green** — success states, verified indicators
- **Gold** — verification badges, source-of-truth markers
- **Inter** — body text and headings
- **JetBrains Mono** — hashes, parcel IDs, immutable data fields

---

## Deployment notes

- Replace `SECRET_KEY` and set `DEBUG=False` before any production deploy
- Swap SQLite for PostgreSQL
- Serve the Django API behind Nginx/Gunicorn
- Deploy contracts to a public testnet (Sepolia) first — set `RPC_URL` and `DEPLOYER_PRIVATE_KEY` in `chain/.env`
- Build the frontend with `npm run build` and serve the `dist/` folder via a CDN or static host

---

## License

MIT
