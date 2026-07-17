from django.db import models
from django.utils import timezone


class LandParcel(models.Model):
    """Represents a registered land parcel on the blockchain registry."""

    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('verified', 'Verified'),
        ('disputed', 'Disputed'),
        ('rejected', 'Rejected'),
    ]

    parcel_id = models.CharField(max_length=50, unique=True)
    owner_name = models.CharField(max_length=255)
    owner_did = models.CharField(max_length=255, blank=True, help_text='Decentralized Identity of owner')
    location = models.CharField(max_length=500)
    area_sqm = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    coordinates = models.JSONField(null=True, blank=True, help_text='GeoJSON polygon coordinates')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    blockchain_hash = models.CharField(max_length=255, blank=True)
    last_action = models.CharField(max_length=100, blank=True, default='Registration')
    registered_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-registered_at']
        verbose_name = 'Land Parcel'
        verbose_name_plural = 'Land Parcels'

    def __str__(self):
        return f'{self.parcel_id} – {self.owner_name}'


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
