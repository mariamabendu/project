"""
issuance.py — Certificate issuance, sharing, and email notification views

Endpoints:
  POST /api/certificates/issue/
      Ministry uploads PDF + metadata.
      1. Hashes the PDF (SHA-256)
      2. Pins it to IPFS via Pinata
      3. Saves/updates the LandParcel record in SQLite with hash + CID
      4. (On-chain anchoring is done by the frontend via MetaMask after receiving the hash)
      Returns: { parcel_id, document_hash, ipfs_cid, ipfs_url, verify_link }

  POST /api/certificates/<parcel_id>/share/
      Seller requests a shareable verification link + QR code.
      Optionally sends a Gmail notification to the buyer.
      Body: { buyer_email, buyer_name }
      Returns: { verify_link, qr_code_base64 }

  POST /api/certificates/<parcel_id>/anchor/
      Ministry frontend confirms the on-chain tx hash after MetaMask signs it.
      Body: { tx_hash, block_number }
      Updates the parcel record and logs a SmartContractEvent.
"""

import hashlib
import base64
import io
import os
import random
import uuid
import requests as http_requests

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone

from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework import status

from .models import LandParcel, SmartContractEvent, OwnerAccount
from .serializers import LandParcelSerializer


# ── Helpers ───────────────────────────────────────────────────────────────────

def _sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _pin_to_pinata(file_bytes: bytes, filename: str, parcel_id: str) -> dict:
    """Upload a file to Pinata and return { cid, url }."""
    jwt = getattr(settings, 'PINATA_JWT', '')
    if not jwt:
        return {'cid': '', 'url': ''}

    files = {'file': (filename, io.BytesIO(file_bytes), 'application/octet-stream')}
    metadata = {
        'name': f'dlvs-cert-{parcel_id}',
        'keyvalues': {'app': 'dlvs', 'parcel_id': parcel_id},
    }
    data = {
        'pinataMetadata': str(metadata).replace("'", '"'),
        'pinataOptions': '{"cidVersion":1}',
    }

    # Use the proper JSON format for metadata
    import json
    form_data = {
        'pinataMetadata': json.dumps({
            'name': f'dlvs-cert-{parcel_id}',
            'keyvalues': {'app': 'dlvs', 'parcel_id': parcel_id},
        }),
        'pinataOptions': json.dumps({'cidVersion': 1}),
    }

    res = http_requests.post(
        'https://api.pinata.cloud/pinning/pinFileToIPFS',
        headers={'Authorization': f'Bearer {jwt}'},
        files={'file': (filename, io.BytesIO(file_bytes), 'application/octet-stream')},
        data=form_data,
        timeout=30,
    )
    res.raise_for_status()
    cid = res.json()['IpfsHash']
    gateway = getattr(settings, 'PINATA_GATEWAY', 'gateway.pinata.cloud')
    return {'cid': cid, 'url': f'https://{gateway}/ipfs/{cid}'}


def _build_verify_link(parcel_id: str) -> str:
    base = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
    return f'{base}/#/verify?parcel_id={parcel_id}'


def _generate_passkey() -> str:
    """6-digit numeric passkey."""
    return f'{random.randint(0, 999999):06d}'


def _send_owner_credentials_email(
    owner_email: str, owner_name: str,
    parcel_id: str, location: str, passkey: str
) -> bool:
    """Email the owner their login username + one-time passkey."""
    frontend = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
    login_url = f'{frontend}/#/owner-login'
    subject = f'DLVS — Your Land Certificate Access Code ({parcel_id})'

    text_body = (
        f'Dear {owner_name},\n\n'
        f'The Ministry of Lands has registered your land certificate on the '
        f'Digital Land Verification System (DLVS).\n\n'
        f'Your login credentials:\n'
        f'  Username:  {parcel_id}\n'
        f'  Passkey:   {passkey}\n\n'
        f'Login at: {login_url}\n\n'
        f'After logging in you will be asked to connect your MetaMask wallet. '
        f'This gives you full control of your certificate — future logins will use '
        f'your wallet instead of this passkey.\n\n'
        f'Keep this passkey safe and do not share it.\n\n'
        f'— Digital Land Verification System\n'
        f'  Ministry of Lands'
    )

    html_body = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  body{{font-family:Inter,system-ui,sans-serif;background:#f7f9fb;margin:0;padding:0}}
  .wrap{{max-width:520px;margin:40px auto;background:#fff;border-radius:16px;border:1px solid #e0e3e5;overflow:hidden}}
  .hdr{{background:#000613;padding:28px 32px}}
  .hdr h1{{color:#fff;margin:0;font-size:18px;font-weight:700}}
  .hdr p{{color:rgba(255,255,255,.5);margin:4px 0 0;font-size:12px}}
  .body{{padding:32px}}
  .body p{{color:#43474e;font-size:15px;line-height:1.6;margin:0 0 14px}}
  .creds{{background:#f2f4f6;border-radius:12px;padding:20px 24px;margin:20px 0}}
  .creds .row{{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}}
  .creds .lbl{{font-size:11px;color:#74777f;text-transform:uppercase;letter-spacing:.08em}}
  .creds .val{{font-size:22px;font-weight:700;color:#000613;font-family:monospace;letter-spacing:.1em}}
  .cta{{display:block;background:#000613;color:#fff;text-decoration:none;padding:14px 24px;border-radius:12px;font-weight:600;font-size:15px;text-align:center;margin:24px 0}}
  .note{{background:#e8f5e9;border-radius:10px;padding:14px 18px;margin-top:16px}}
  .note p{{color:#1b5e20;font-size:13px;margin:0}}
  .ftr{{padding:18px 32px;border-top:1px solid #e0e3e5}}
  .ftr p{{color:#74777f;font-size:12px;margin:0}}
</style></head>
<body><div class="wrap">
  <div class="hdr">
    <h1>Your Certificate is Registered</h1>
    <p>Digital Land Verification System &nbsp;·&nbsp; Ministry of Lands</p>
  </div>
  <div class="body">
    <p>Dear <strong>{owner_name}</strong>,</p>
    <p>Your land certificate for parcel <strong>{parcel_id}</strong> ({location}) has been registered on the DLVS blockchain ledger.</p>
    <div class="creds">
      <div class="row"><span class="lbl">Username (Parcel ID)</span></div>
      <div class="val" style="font-size:18px;margin-bottom:16px">{parcel_id}</div>
      <div class="row"><span class="lbl">One-Time Passkey</span></div>
      <div class="val">{passkey}</div>
    </div>
    <a href="{login_url}" class="cta">Access Your Certificate &rarr;</a>
    <div class="note">
      <p>&#128274; After logging in you will be asked to connect your MetaMask wallet. Once linked, your wallet becomes your key — no passkey needed again.</p>
    </div>
  </div>
  <div class="ftr"><p>Do not share your passkey. This email was sent by the Digital Land Verification System.</p></div>
</div></body></html>"""

    try:
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[owner_email],
        )
        msg.attach_alternative(html_body, 'text/html')
        msg.send()
        return True
    except Exception as exc:
        print(f'[issuance] Owner credentials email failed: {exc}')
        return False


def _generate_qr_base64(data: str) -> str:
    """Generate a QR code PNG and return it as a base64 data URI."""
    try:
        import qrcode
        qr = qrcode.QRCode(version=1, box_size=8, border=2)
        qr.add_data(data)
        qr.make(fit=True)
        img = qr.make_image(fill_color='#000613', back_color='white')
        buf = io.BytesIO()
        img.save(buf, format='PNG')
        b64 = base64.b64encode(buf.getvalue()).decode()
        return f'data:image/png;base64,{b64}'
    except ImportError:
        return ''


def _send_buyer_email(buyer_email: str, buyer_name: str, owner_name: str,
                      parcel_id: str, location: str, verify_link: str, qr_b64: str):
    """Send a Gmail verification link email to the buyer."""
    subject = f'DLVS — Land Certificate Verification Link for Parcel {parcel_id}'

    text_body = (
        f'Hello {buyer_name},\n\n'
        f'{owner_name} has shared a land certificate with you for parcel {parcel_id} ({location}).\n\n'
        f'Click the link below to verify the certificate is authentic before proceeding with any payment:\n\n'
        f'{verify_link}\n\n'
        f'This link opens the DLVS verification page directly — no manual entry needed.\n\n'
        f'If the verification shows MATCH, the certificate is authentic.\n'
        f'If it shows MISMATCH or NOT FOUND, do not proceed with payment.\n\n'
        f'— Digital Land Verification System\n'
        f'  Ministry of Lands'
    )

    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><style>
      body {{ font-family: Inter, system-ui, sans-serif; background: #f7f9fb; margin: 0; padding: 0; }}
      .container {{ max-width: 560px; margin: 40px auto; background: #fff; border-radius: 16px;
                    border: 1px solid #e0e3e5; overflow: hidden; }}
      .header {{ background: #000613; padding: 28px 32px; }}
      .header h1 {{ color: #fff; margin: 0; font-size: 20px; font-weight: 700; }}
      .header p {{ color: rgba(255,255,255,0.6); margin: 4px 0 0; font-size: 13px; }}
      .body {{ padding: 32px; }}
      .body p {{ color: #43474e; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }}
      .parcel-card {{ background: #f2f4f6; border-radius: 12px; padding: 16px 20px; margin: 20px 0; }}
      .parcel-card .label {{ font-size: 11px; color: #74777f; text-transform: uppercase;
                              letter-spacing: 0.08em; margin-bottom: 4px; }}
      .parcel-card .value {{ font-size: 15px; font-weight: 600; color: #000613; font-family: 'JetBrains Mono', monospace; }}
      .cta {{ display: block; background: #000613; color: #fff; text-decoration: none;
               padding: 16px 28px; border-radius: 12px; font-weight: 600; font-size: 15px;
               text-align: center; margin: 24px 0; }}
      .warning {{ background: #ffdad6; border-radius: 10px; padding: 14px 18px; margin-top: 20px; }}
      .warning p {{ color: #93000a; font-size: 13px; margin: 0; }}
      .footer {{ padding: 20px 32px; border-top: 1px solid #e0e3e5; }}
      .footer p {{ color: #74777f; font-size: 12px; margin: 0; }}
      {'<img src="' + qr_b64 + '" style="width:160px;height:160px;display:block;margin:20px auto;" alt="QR Code" />' if qr_b64 else ''}
    </style></head>
    <body>
    <div class="container">
      <div class="header">
        <h1>DLVS — Land Certificate Verification</h1>
        <p>Digital Land Verification System &nbsp;·&nbsp; Ministry of Lands</p>
      </div>
      <div class="body">
        <p>Hello <strong>{buyer_name}</strong>,</p>
        <p><strong>{owner_name}</strong> has shared a land certificate with you. Verify it before making any payment.</p>
        <div class="parcel-card">
          <div class="label">Parcel ID</div>
          <div class="value">{parcel_id}</div>
          <div class="label" style="margin-top:10px">Location</div>
          <div class="value" style="font-family:inherit;font-size:14px">{location}</div>
        </div>
        <a href="{verify_link}" class="cta">Verify Certificate Now &rarr;</a>
        <p style="font-size:13px;color:#74777f">Or copy this link: <br><code style="word-break:break-all">{verify_link}</code></p>
        <div class="warning">
          <p>&#9888; If verification shows <strong>MISMATCH</strong> or <strong>NOT FOUND</strong>, do not proceed with payment. Contact the Ministry of Lands immediately.</p>
        </div>
      </div>
      <div class="footer">
        <p>This message was sent by the Digital Land Verification System. Do not reply to this email.</p>
      </div>
    </div>
    </body></html>
    """

    try:
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[buyer_email],
        )
        msg.attach_alternative(html_body, 'text/html')
        msg.send()
        return True
    except Exception as exc:
        print(f'[issuance] Email send failed: {exc}')
        return False


# ── Views ─────────────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def issue_certificate(request):
    """
    POST /api/certificates/issue/
    Multipart form:
      - certificate_file  (required) — PDF or image
      - parcel_id         (required)
      - owner_name        (required)
      - location          (required)
      - owner_did         (optional)
      - owner_email       (optional)
      - area_sqm          (optional)

    Steps:
      1. Hash the uploaded file (SHA-256)
      2. Pin to IPFS via Pinata
      3. Save/update the LandParcel in SQLite
      4. Return hash + CID so the frontend can call MetaMask to anchor on-chain
    """
    cert_file  = request.FILES.get('certificate_file')
    parcel_id  = (request.data.get('parcel_id')   or '').strip()
    owner_name = (request.data.get('owner_name')  or '').strip()

    if not cert_file:
        return Response({'detail': 'certificate_file is required.'}, status=status.HTTP_400_BAD_REQUEST)
    if not parcel_id:
        return Response({'detail': 'parcel_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
    if not owner_name:
        return Response({'detail': 'owner_name is required.'}, status=status.HTTP_400_BAD_REQUEST)

    instrument_number = (request.data.get('instrument_number') or '').strip()
    owner_email       = (request.data.get('owner_email')       or '').strip()
    owner_whatsapp    = (request.data.get('owner_whatsapp')    or '').strip()
    district          = (request.data.get('district')          or '').strip()
    chiefdom          = (request.data.get('chiefdom')          or '').strip()
    locality          = (request.data.get('locality')          or '').strip()
    location          = ', '.join(p for p in [locality, chiefdom, district] if p)
    area_sqm          = request.data.get('area_sqm') or None
    date_of_issuance  = request.data.get('date_of_issuance') or None

    # 1. Hash the PDF
    file_bytes = cert_file.read()
    doc_hash   = _sha256_hex(file_bytes)

    # 2. Compute data_hash from metadata fields
    import hashlib as _hl
    meta_str  = '|'.join([
        instrument_number, parcel_id, owner_name, owner_email,
        district, chiefdom, locality, str(area_sqm or ''), str(date_of_issuance or ''),
    ])
    data_hash = _hl.sha256(meta_str.encode()).hexdigest()

    # 3. Pin to IPFS
    try:
        pinata_result = _pin_to_pinata(file_bytes, cert_file.name, parcel_id)
    except Exception as exc:
        pinata_result = {'cid': '', 'url': ''}
        print(f'[issuance] Pinata upload failed: {exc}')

    # 4. Save/update the Django record
    parcel, created = LandParcel.objects.update_or_create(
        parcel_id=parcel_id,
        defaults={
            'instrument_number': instrument_number,
            'owner_name':        owner_name,
            'owner_email':       owner_email,
            'owner_whatsapp':    owner_whatsapp,
            'district':          district,
            'chiefdom':          chiefdom,
            'locality':          locality,
            'location':          location,
            'area_sqm':          area_sqm,
            'date_of_issuance':  date_of_issuance or None,
            'document_hash':     doc_hash,
            'data_hash':         data_hash,
            'blockchain_hash':   doc_hash,
            'ipfs_cid':          pinata_result['cid'],
            'ipfs_url':          pinata_result['url'],
            'status':            'pending_wallet',
            'last_action':       'Certificate Issued',
        }
    )

    verify_link = _build_verify_link(parcel_id)

    # ── 5. Create / reset the owner passkey account ────────────────────────
    passkey   = _generate_passkey()
    pk_hash   = hashlib.sha256(passkey.encode()).hexdigest()
    OwnerAccount.objects.update_or_create(
        parcel=parcel,
        defaults={'passkey_hash': pk_hash, 'passkey_used': False}
    )

    # ── 6. Email credentials to the owner ──────────────────────────────────
    creds_sent = False
    if owner_email:
        creds_sent = _send_owner_credentials_email(
            owner_email=owner_email,
            owner_name=owner_name,
            parcel_id=parcel_id,
            location=location,
            passkey=passkey,
        )

    return Response({
        'parcel_id':        parcel_id,
        'document_hash':    doc_hash,
        'data_hash':        data_hash,
        'ipfs_cid':         pinata_result['cid'],
        'ipfs_url':         pinata_result['url'],
        'verify_link':      verify_link,
        'created':          created,
        'owner_username':  parcel_id,
        'owner_passkey':   passkey,          # shown once in the modal; also emailed
        'credentials_sent': creds_sent,
    }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def anchor_certificate(request, parcel_id):
    """
    POST /api/certificates/<parcel_id>/anchor/
    Body: { tx_hash, block_number }

    Called after MetaMask signs the on-chain anchorCertificate() transaction.
    Updates parcel status to 'verified' and logs the SmartContractEvent.
    """
    tx_hash      = (request.data.get('tx_hash')    or '').strip()
    block_number = request.data.get('block_number')

    try:
        parcel = LandParcel.objects.get(parcel_id=parcel_id)
    except LandParcel.DoesNotExist:
        return Response({'detail': 'Parcel not found.'}, status=status.HTTP_404_NOT_FOUND)

    parcel.chain_tx_hash  = tx_hash
    parcel.status         = 'anchored'
    parcel.anchor_timestamp = timezone.now()
    parcel.last_action    = 'Anchored on Chain'
    parcel.save(update_fields=['chain_tx_hash', 'status', 'anchor_timestamp', 'last_action', 'updated_at'])

    # Log the smart contract event
    SmartContractEvent.objects.create(
        contract_id      = tx_hash or f'anchor-{parcel_id}-{uuid.uuid4().hex[:8]}',
        event_type       = 'title_issuance',
        parcel           = parcel,
        parcel_id_ref    = parcel_id,
        block_number     = int(block_number) if block_number else None,
        transaction_hash = tx_hash,
        payload          = {
            'parcel_id':     parcel_id,
            'cert_hash':     parcel.blockchain_hash,
            'ipfs_cid':      parcel.ipfs_cid,
            'anchored_by':   str(request.user),
        },
        status='success',
    )

    return Response({
        'parcel_id':   parcel_id,
        'status':      parcel.status,
        'tx_hash':     tx_hash,
        'block_number': block_number,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def share_certificate(request, parcel_id):
    """
    POST /api/certificates/<parcel_id>/share/
    Body: { buyer_email, buyer_name }

    Generates a shareable verification link + QR code.
    If buyer_email is supplied, sends a Gmail notification.
    """
    buyer_email = (request.data.get('buyer_email') or '').strip()
    buyer_name  = (request.data.get('buyer_name')  or 'Buyer').strip()

    try:
        parcel = LandParcel.objects.get(parcel_id=parcel_id)
    except LandParcel.DoesNotExist:
        return Response({'detail': 'Parcel not found.'}, status=status.HTTP_404_NOT_FOUND)

    verify_link = _build_verify_link(parcel_id)
    qr_b64      = _generate_qr_base64(verify_link)

    email_sent = False
    if buyer_email:
        email_sent = _send_buyer_email(
            buyer_email=buyer_email,
            buyer_name=buyer_name,
            owner_name=parcel.owner_name,
            parcel_id=parcel_id,
            location=parcel.location,
            verify_link=verify_link,
            qr_b64=qr_b64,
        )

    return Response({
        'parcel_id':   parcel_id,
        'verify_link': verify_link,
        'qr_code':     qr_b64,
        'email_sent':  email_sent,
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def certificate_public(request, parcel_id):
    """
    GET /api/certificates/<parcel_id>/public/
    Returns public-safe metadata for the verify page (no PII exposed until hash matches).
    Only returns: parcel_id, location, status, ipfs_cid.
    """
    try:
        parcel = LandParcel.objects.get(parcel_id=parcel_id)
    except LandParcel.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    return Response({
        'parcel_id': parcel.parcel_id,
        'location':  parcel.location,
        'status':    parcel.status,
        'ipfs_cid':  parcel.ipfs_cid,
    })
