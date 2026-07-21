"""
wallet_auth.py — MetaMask / EIP-191 wallet authentication with on-chain officer check

Flow:
  1. GET  /api/auth/wallet/nonce/?address=0x...   → one-time sign-in message
  2. POST /api/auth/wallet/verify/                 → verify signature + isOfficer()
        If isOfficer() == true  → JWT with is_officer=true, redirects to /admin
        If isOfficer() == false → JWT with is_officer=false (plain wallet user)
"""

import os
import re

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from Crypto.Hash import keccak as _keccak_lib
import coincurve

User = get_user_model()

NONCE_TTL = 300  # seconds

# ── Minimal ABI for isOfficer() ───────────────────────────────────────────────
IS_OFFICER_ABI = [
    {
        "inputs": [{"internalType": "address", "name": "", "type": "address"}],
        "name": "isOfficer",
        "outputs": [{"internalType": "bool", "name": "", "type": "bool"}],
        "stateMutability": "view",
        "type": "function",
    }
]


# ── Crypto helpers ────────────────────────────────────────────────────────────

def _keccak256(data: bytes) -> bytes:
    k = _keccak_lib.new(digest_bits=256)
    k.update(data)
    return k.digest()


def _eth_message_hash(message: str) -> bytes:
    msg_bytes = message.encode("utf-8")
    prefix    = f"\x19Ethereum Signed Message:\n{len(msg_bytes)}".encode("utf-8")
    return _keccak256(prefix + msg_bytes)


def _recover_address(message: str, signature_hex: str) -> str:
    sig = bytes.fromhex(signature_hex.removeprefix("0x"))
    if len(sig) != 65:
        raise ValueError("Signature must be 65 bytes.")

    msg_hash = _eth_message_hash(message)
    v = sig[64]
    if v in (27, 28):
        v -= 27
    if v not in (0, 1):
        raise ValueError(f"Invalid v value: {v + 27}")

    recoverable_sig = sig[:64] + bytes([v])
    pub = coincurve.PublicKey.from_signature_and_message(
        recoverable_sig, msg_hash, hasher=None
    )
    pub_bytes = pub.format(compressed=False)[1:]
    addr_hash = _keccak256(pub_bytes)
    return "0x" + addr_hash[-20:].hex()


# ── On-chain officer check ────────────────────────────────────────────────────

def _check_is_officer(address: str) -> bool:
    """
    Call LandRegistry.isOfficer(address) via the local Hardhat RPC.
    Returns False gracefully if the contract address is not configured or
    the node is unreachable (so login still works during local dev without chain).
    """
    registry_address = getattr(settings, "LAND_REGISTRY_ADDRESS", "").strip()
    rpc_url          = getattr(settings, "HARDHAT_RPC_URL", "http://127.0.0.1:8545")

    if not registry_address:
        # No contract configured — skip the check (dev mode)
        return True

    try:
        from web3 import Web3
        w3 = Web3(Web3.HTTPProvider(rpc_url, request_kwargs={"timeout": 5}))
        contract = w3.eth.contract(
            address=Web3.to_checksum_address(registry_address),
            abi=IS_OFFICER_ABI,
        )
        return contract.functions.isOfficer(
            Web3.to_checksum_address(address)
        ).call()
    except Exception as exc:
        # Log and fail open in dev; in production you'd want to fail closed
        print(f"[wallet_auth] isOfficer() check failed: {exc}")
        return False


# ── Nonce helpers ─────────────────────────────────────────────────────────────

def _nonce_cache_key(address: str) -> str:
    return f"dlvs_wallet_nonce_{address.lower()}"


def _build_message(address: str, nonce: str) -> str:
    return (
        f"Sign in to DLVS — Digital Land Verification System\n"
        f"Address: {address}\n"
        f"Nonce: {nonce}\n"
        f"This request will not trigger a blockchain transaction or cost any gas."
    )


# ── Views ─────────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([AllowAny])
def wallet_nonce(request):
    """GET /api/auth/wallet/nonce/?address=0x..."""
    address = (request.query_params.get("address") or "").strip().lower()

    if not re.fullmatch(r"0x[0-9a-f]{40}", address):
        return Response({"detail": "Invalid Ethereum address."}, status=status.HTTP_400_BAD_REQUEST)

    nonce   = os.urandom(16).hex()
    message = _build_message(address, nonce)
    cache.set(_nonce_cache_key(address), nonce, timeout=NONCE_TTL)

    return Response({"nonce": nonce, "message": message})


@api_view(["POST"])
@permission_classes([AllowAny])
def wallet_verify(request):
    """
    POST /api/auth/wallet/verify/
    Body: { "address": "0x...", "signature": "0x..." }

    Verifies signature, then checks on-chain isOfficer().
    Returns JWT with is_officer claim so the frontend knows where to redirect.
    """
    address   = (request.data.get("address")   or "").strip().lower()
    signature = (request.data.get("signature") or "").strip()

    if not re.fullmatch(r"0x[0-9a-f]{40}", address):
        return Response({"detail": "Invalid address."}, status=status.HTTP_400_BAD_REQUEST)
    if not signature:
        return Response({"detail": "Signature is required."}, status=status.HTTP_400_BAD_REQUEST)

    # Consume nonce
    key   = _nonce_cache_key(address)
    nonce = cache.get(key)
    if not nonce:
        return Response(
            {"detail": "Nonce expired or not found. Please try again."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    cache.delete(key)

    message = _build_message(address, nonce)

    # Verify signature
    try:
        recovered = _recover_address(message, signature)
    except Exception as exc:
        return Response(
            {"detail": f"Signature verification failed: {exc}"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if recovered.lower() != address:
        return Response(
            {"detail": "Signature does not match the provided address."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    # ── On-chain officer check ─────────────────────────────────────────────
    is_officer = _check_is_officer(address)

    # Find or create user
    username = f"wallet_{address}"
    short    = address[:6] + "..." + address[-4:]
    user, created = User.objects.get_or_create(
        username=username,
        defaults={
            "first_name": short,
            "is_staff":   is_officer,   # staff = Ministry officer
            "is_active":  True,
        },
    )

    # Keep is_staff in sync with on-chain status
    if user.is_staff != is_officer:
        user.is_staff = is_officer
        user.save(update_fields=["is_staff"])

    # Issue JWT
    token = RefreshToken.for_user(user)
    token["username"]     = user.username
    token["full_name"]    = short
    token["wallet"]       = address
    token["is_officer"]   = is_officer   # ← key claim frontend uses to route
    token["is_staff"]     = is_officer
    token["is_superuser"] = user.is_superuser
    token["auth_method"]  = "metamask"

    return Response({
        "access":     str(token.access_token),
        "refresh":    str(token),
        "wallet":     address,
        "is_officer": is_officer,
        "created":    created,
    })
