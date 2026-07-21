from django.db import models
from django.utils import timezone


class LandParcel(models.Model):
    """
    Represents a registered land parcel.
    Fields match the Ministry of Lands issuance form exactly.
    """

    STATUS_CHOICES = [
        ('pending_wallet',  'Pending Wallet Link'),
        ('anchored',        'Anchored'),
        ('disputed',        'Disputed'),
        ('transferred',     'Transferred'),
    ]

    # ── Admin-filled at issuance ───────────────────────────────────────────
    instrument_number = models.CharField(
        max_length=100, blank=True,
        help_text='Certificate / Instrument number printed on the physical title'
    )
    parcel_id   = models.CharField(max_length=50, unique=True, help_text='Unique parcel identifier')
    owner_name  = models.CharField(max_length=255)
    owner_email = models.EmailField(blank=True, help_text='Used to send login credentials')
    owner_whatsapp = models.CharField(
        max_length=20, blank=True,
        help_text='WhatsApp number for future notifications (not used for passkey delivery)'
    )

    # Location hierarchy (Sierra Leone administrative structure)
    district   = models.CharField(max_length=100, blank=True)
    chiefdom   = models.CharField(max_length=100, blank=True, help_text='Chiefdom / Section')
    locality   = models.CharField(max_length=255, blank=True, help_text='Locality / Community')
    location   = models.CharField(
        max_length=500, blank=True,
        help_text='Full location string (auto-built from district/chiefdom/locality)'
    )

    area_sqm    = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    coordinates = models.JSONField(null=True, blank=True, help_text='GeoJSON polygon coordinates')
    date_of_issuance = models.DateField(null=True, blank=True, help_text='Date on the physical certificate')

    # ── System-generated ──────────────────────────────────────────────────
    status          = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending_wallet')
    document_hash   = models.CharField(max_length=64, blank=True, help_text='SHA-256 of the certificate PDF')
    data_hash       = models.CharField(max_length=64, blank=True, help_text='SHA-256 of combined metadata fields 2-11')
    blockchain_hash = models.CharField(max_length=255, blank=True, help_text='Legacy alias for document_hash')
    ipfs_cid        = models.CharField(max_length=255, blank=True)
    ipfs_url        = models.URLField(max_length=500, blank=True)
    owner_did       = models.CharField(max_length=42, blank=True, help_text='Owner wallet address (0x...) — set after MetaMask link')
    chain_tx_hash   = models.CharField(max_length=255, blank=True, help_text='On-chain transaction hash after anchorCertificate()')
    anchor_timestamp = models.DateTimeField(null=True, blank=True, help_text='Block timestamp of on-chain anchor')
    last_action     = models.CharField(max_length=100, blank=True, default='Issued')
    registered_at   = models.DateTimeField(default=timezone.now)
    updated_at      = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-registered_at']
        verbose_name = 'Land Parcel'
        verbose_name_plural = 'Land Parcels'

    def __str__(self):
        return f'{self.parcel_id} – {self.owner_name}'

    def build_location_string(self):
        """Concatenate the location hierarchy into a human-readable string."""
        parts = [p for p in [self.locality, self.chiefdom, self.district] if p]
        return ', '.join(parts)

    def compute_data_hash(self) -> str:
        """
        SHA-256 of the combined metadata string (fields 2–11).
        Deterministic — same inputs always produce the same hash.
        """
        import hashlib
        parts = '|'.join([
            self.instrument_number or '',
            self.parcel_id or '',
            self.owner_name or '',
            self.owner_email or '',
            self.district or '',
            self.chiefdom or '',
            self.locality or '',
            str(self.area_sqm or ''),
            str(self.date_of_issuance or ''),
        ])
        return hashlib.sha256(parts.encode()).hexdigest()


class Verification(models.Model):
    """Tracks verification requests and outcomes for land parcels."""

    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('verified', 'Verified'),
        ('rejected', 'Rejected'),
    ]

    parcel = models.ForeignKey(LandParcel, on_delete=models.CASCADE, related_name='verifications')
    requested_by = models.CharField(max_length=255, help_text='Name or DID of requester')
    verifier = models.CharField(max_length=255, blank=True, help_text='Government officer or automated contract')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    notes = models.TextField(blank=True)
    blockchain_tx = models.CharField(max_length=255, blank=True, help_text='Transaction hash of verification event')
    created_at = models.DateTimeField(default=timezone.now)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Verification'
        verbose_name_plural = 'Verifications'

    def __str__(self):
        return f'Verification [{self.status}] for {self.parcel.parcel_id}'


class Dispute(models.Model):
    """Records land ownership disputes and their resolution status."""

    STATUS_CHOICES = [
        ('open', 'Open'),
        ('under_review', 'Under Review'),
        ('resolved', 'Resolved'),
        ('escalated', 'Escalated'),
    ]

    parcel = models.ForeignKey(LandParcel, on_delete=models.CASCADE, related_name='disputes')
    claimant_name = models.CharField(max_length=255)
    claimant_did = models.CharField(max_length=255, blank=True)
    description = models.TextField()
    evidence_hash = models.CharField(max_length=255, blank=True, help_text='IPFS hash of dispute evidence')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='open')
    resolution_notes = models.TextField(blank=True)
    filed_at = models.DateTimeField(default=timezone.now)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-filed_at']
        verbose_name = 'Dispute'
        verbose_name_plural = 'Disputes'

    def __str__(self):
        return f'Dispute [{self.status}] on {self.parcel.parcel_id} by {self.claimant_name}'


class SmartContractEvent(models.Model):
    """Logs smart contract executions anchored to the blockchain."""

    EVENT_TYPES = [
        ('title_issuance', 'Title Issuance'),
        ('title_transfer', 'Title Transfer'),
        ('lien_registry', 'Lien Registry'),
        ('dispute_escalation', 'Dispute Escalation'),
        ('verification', 'Verification'),
        ('other', 'Other'),
    ]

    contract_id = models.CharField(max_length=100, unique=True)
    event_type = models.CharField(max_length=30, choices=EVENT_TYPES)
    parcel = models.ForeignKey(
        LandParcel, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='contract_events'
    )
    parcel_id_ref = models.CharField(max_length=50, blank=True, help_text='Parcel ID string for display')
    block_number = models.BigIntegerField(null=True, blank=True)
    transaction_hash = models.CharField(max_length=255, blank=True)
    payload = models.JSONField(null=True, blank=True, help_text='Contract execution payload / input data')
    status = models.CharField(max_length=50, default='success')
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Smart Contract Event'
        verbose_name_plural = 'Smart Contract Events'

    def __str__(self):
        return f'{self.contract_id} [{self.event_type}]'


class OwnerAccount(models.Model):
    """
    Temporary passkey account created when the Ministry issues a certificate.

    Flow:
      1. Ministry issues cert → system creates OwnerAccount with a 6-digit passkey
      2. Owner receives email with username (parcel_id) + passkey
      3. Owner logs in with passkey → prompted to connect MetaMask wallet
      4. Wallet address saved → future logins use MetaMask only
    """
    parcel      = models.OneToOneField(
        LandParcel, on_delete=models.CASCADE, related_name='owner_account'
    )
    # username = parcel_id (displayed to the owner as their login handle)
    passkey_hash = models.CharField(
        max_length=255, blank=True,
        help_text='bcrypt/SHA-256 hash of the one-time passkey'
    )
    passkey_used = models.BooleanField(
        default=False,
        help_text='True after the owner has logged in with the passkey at least once'
    )
    wallet_address = models.CharField(
        max_length=42, blank=True,
        help_text='Owner Ethereum wallet address (0x...) — set after first login'
    )
    wallet_linked_at = models.DateTimeField(null=True, blank=True)
    created_at  = models.DateTimeField(default=timezone.now)
    last_login  = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = 'Owner Account'
        verbose_name_plural = 'Owner Accounts'

    def __str__(self):
        return f'OwnerAccount for {self.parcel.parcel_id} ({self.parcel.owner_name})'
