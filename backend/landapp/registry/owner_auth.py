"""
owner_auth.py — Passkey + wallet auth for land certificate owners (sellers)

Flow:
  POST /api/auth/owner/login/
      Body: { parcel_id, passkey }
      Verifies passkey → issues JWT with role='owner'
      Returns: { access, refresh, passkey_used, wallet_address, needs_wallet }

  POST /api/auth/owner/link-wallet/
      Body: { address, signature }   (owner must be authenticated)
      Verifies EIP-191 signature → saves wallet to OwnerAccount
      Future logins can use MetaMask via existing /api/auth/wallet/ endpoints

  GET  /api/owner/me/
      Returns the owner's parcel details (authenticated owners only)
"""

import hashlib
import re

from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from .models import LandParcel, OwnerAccount
from .wallet_auth import _recover_address


# ── Helpers ───────────────────────────────────────────────────────────────────

def _hash_passkey(passkey: str) -> str:
    """SHA-256 hash of the passkey (sufficient for a short-lived one-time code)."""
    return hashlib.sha256(passkey.encode()).hexdigest()


def _issue_owner_jwt(owner: OwnerAccount):
    """Issue a JWT for a land certificate owner."""
    from django.contrib.auth import get_user_model
    User = get_user_model()

    username = f'owner_{owner.parcel.parcel_id}'
    user, _ = User.objects.get_or_create(
        username=username,
        defaults={
            'first_name': owner.parcel.owner_name,
            'is_staff':   False,
            'is_active':  True,
        },
    )

    refresh = RefreshToken.for_user(user)
    refresh['role']          = 'owner'
    refresh['parcel_id']     = owner.parcel.parcel_id
    refresh['owner_name']    = owner.parcel.owner_name
    refresh['wallet']        = owner.wallet_address
    refresh['passkey_used']  = owner.passkey_used
    refresh['is_staff']      = False
    refresh['is_superuser']  = False
    return str(refresh.access_token), str(refresh)


# ── Views ─────────────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
def owner_login(request):
    """
    POST /api/auth/owner/login/
    Body: { parcel_id, passkey }

    First-time login uses the passkey sent by the Ministry.
    After connecting a wallet, the owner uses MetaMask instead.
    """
    parcel_id = (request.data.get('parcel_id') or '').strip().upper()
    passkey   = (request.data.get('passkey')   or '').strip()

    if not parcel_id:
        return Response({'detail': 'Parcel ID is required.'}, status=status.HTTP_400_BAD_REQUEST)
    if not passkey:
        return Response({'detail': 'Passkey is required.'}, status=status.HTTP_400_BAD_REQUEST)

    # Look up the parcel
    try:
        parcel = LandParcel.objects.get(parcel_id=parcel_id)
    except LandParcel.DoesNotExist:
        return Response(
            {'detail': 'No certificate found for this Parcel ID.'},
            status=status.HTTP_404_NOT_FOUND,
        )

    # Look up the owner account
    try:
        owner = parcel.owner_account
    except OwnerAccount.DoesNotExist:
        return Response(
            {'detail': 'This certificate has no owner account yet. Contact the Ministry.'},
            status=status.HTTP_404_NOT_FOUND,
        )

    # Verify passkey
    if owner.passkey_hash != _hash_passkey(passkey):
        return Response(
            {'detail': 'Incorrect passkey. Check the email sent by the Ministry.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    # Mark passkey as used and record login
    first_login = not owner.passkey_used
    owner.passkey_used = True
    owner.last_login   = timezone.now()
    owner.save(update_fields=['passkey_used', 'last_login'])

    access, refresh = _issue_owner_jwt(owner)

    return Response({
        'access':          access,
        'refresh':         refresh,
        'parcel_id':       parcel.parcel_id,
        'owner_name':      parcel.owner_name,
        'wallet_address':  owner.wallet_address,
        'needs_wallet':    not bool(owner.wallet_address),   # True → show connect prompt
        'first_login':     first_login,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def link_wallet(request):
    """
    POST /api/auth/owner/link-wallet/
    Body: { address, signature, nonce_message }

    Owner signs a nonce with MetaMask → wallet address saved to OwnerAccount.
    The nonce_message must match what the frontend generated.
    After this, the owner can use /api/auth/wallet/ for future logins.
    """
    address       = (request.data.get('address')       or '').strip().lower()
    signature     = (request.data.get('signature')     or '').strip()
    nonce_message = (request.data.get('nonce_message') or '').strip()

    if not re.fullmatch(r'0x[0-9a-f]{40}', address):
        return Response({'detail': 'Invalid Ethereum address.'}, status=status.HTTP_400_BAD_REQUEST)
    if not signature:
        return Response({'detail': 'Signature required.'}, status=status.HTTP_400_BAD_REQUEST)
    if not nonce_message:
        return Response({'detail': 'nonce_message required.'}, status=status.HTTP_400_BAD_REQUEST)

    # Verify signature
    try:
        recovered = _recover_address(nonce_message, signature)
    except Exception as exc:
        return Response(
            {'detail': f'Signature verification failed: {exc}'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if recovered.lower() != address:
        return Response(
            {'detail': 'Signature does not match the provided address.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    # Find the owner account from the JWT claims
    parcel_id = getattr(request.auth, 'payload', {}).get('parcel_id') or ''
    if not parcel_id:
        # Fallback: try to infer from username (owner_<parcel_id>)
        uname = request.user.username
        if uname.startswith('owner_'):
            parcel_id = uname[6:]

    if not parcel_id:
        return Response({'detail': 'Cannot identify owner account.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        owner = OwnerAccount.objects.get(parcel__parcel_id=parcel_id)
    except OwnerAccount.DoesNotExist:
        return Response({'detail': 'Owner account not found.'}, status=status.HTTP_404_NOT_FOUND)

    # Save wallet address to parcel and owner account
    owner.wallet_address    = address
    owner.wallet_linked_at  = timezone.now()
    owner.save(update_fields=['wallet_address', 'wallet_linked_at'])

    # Also update the parcel's owner_did field
    owner.parcel.owner_did = address
    owner.parcel.save(update_fields=['owner_did', 'updated_at'])

    # Issue a fresh JWT with wallet info
    access, refresh = _issue_owner_jwt(owner)

    return Response({
        'access':         access,
        'refresh':        refresh,
        'wallet_address': address,
        'message':        'Wallet linked. You can now sign in with MetaMask.',
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def owner_me(request):
    """
    GET /api/owner/me/
    Returns the authenticated owner's parcel + certificate details.
    """
    parcel_id = getattr(request.auth, 'payload', {}).get('parcel_id') or ''
    if not parcel_id:
        uname = request.user.username
        if uname.startswith('owner_'):
            parcel_id = uname[6:]
        elif uname.startswith('wallet_'):
            # Wallet-authenticated owner — find via owner_did
            wallet = uname[7:]
            try:
                owner = OwnerAccount.objects.select_related('parcel').get(wallet_address=wallet)
                parcel_id = owner.parcel.parcel_id
            except OwnerAccount.DoesNotExist:
                return Response({'detail': 'No certificate linked to this wallet.'}, status=status.HTTP_404_NOT_FOUND)

    try:
        parcel = LandParcel.objects.get(parcel_id=parcel_id)
    except LandParcel.DoesNotExist:
        return Response({'detail': 'Certificate not found.'}, status=status.HTTP_404_NOT_FOUND)

    from django.conf import settings
    frontend = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')

    return Response({
        'parcel_id':      parcel.parcel_id,
        'owner_name':     parcel.owner_name,
        'location':       parcel.location,
        'area_sqm':       str(parcel.area_sqm) if parcel.area_sqm else None,
        'status':         parcel.status,
        'blockchain_hash': parcel.blockchain_hash,
        'ipfs_cid':       parcel.ipfs_cid,
        'ipfs_url':       parcel.ipfs_url,
        'chain_tx_hash':  parcel.chain_tx_hash,
        'registered_at':  parcel.registered_at,
        'verify_link':    f'{frontend}/#/verify?parcel_id={parcel.parcel_id}',
        'wallet_address': getattr(parcel, 'owner_account', None) and parcel.owner_account.wallet_address or '',
    })
