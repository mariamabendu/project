from rest_framework import viewsets, filters, status
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from django.utils import timezone
from django.db.models import Count, Q

from .models import LandParcel, Verification, Dispute, SmartContractEvent
from .serializers import (
    LandParcelSerializer,
    LandParcelListSerializer,
    VerificationSerializer,
    DisputeSerializer,
    SmartContractEventSerializer,
)


class LandParcelViewSet(viewsets.ModelViewSet):
    """
    CRUD + search for land parcels.
    All actions require a valid JWT Bearer token.
    GET    /api/parcels/          → list (lightweight)
    POST   /api/parcels/          → create
    GET    /api/parcels/{id}/     → retrieve (with nested verifications/disputes/events)
    PUT    /api/parcels/{id}/     → full update
    PATCH  /api/parcels/{id}/     → partial update
    DELETE /api/parcels/{id}/     → delete
    GET    /api/parcels/stats/    → aggregate KPI stats
    """
    queryset = LandParcel.objects.all()
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['parcel_id', 'owner_name', 'location', 'owner_did']
    ordering_fields = ['registered_at', 'updated_at', 'status', 'parcel_id']
    ordering = ['-registered_at']

    def get_serializer_class(self):
        # Use lightweight serializer for list; full for detail/create/update
        if self.action == 'list':
            return LandParcelListSerializer
        return LandParcelSerializer

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """
        Returns aggregate KPI data for the admin dashboard.
        GET /api/parcels/stats/
        """
        total = LandParcel.objects.count()
        by_status = LandParcel.objects.values('status').annotate(count=Count('id'))
        pending_verifications = Verification.objects.filter(status='pending').count()
        resolved_disputes = Dispute.objects.filter(status='resolved').count()
        open_disputes = Dispute.objects.filter(status__in=['open', 'under_review', 'escalated']).count()
        fraud_flagged = LandParcel.objects.filter(status='disputed').count()

        return Response({
            'total_parcels': total,
            'by_status': {item['status']: item['count'] for item in by_status},
            'pending_verifications': pending_verifications,
            'resolved_disputes': resolved_disputes,
            'open_disputes': open_disputes,
            'fraud_flagged': fraud_flagged,
        })


class VerificationViewSet(viewsets.ModelViewSet):
    """CRUD for verification records. Requires JWT authentication."""
    queryset = Verification.objects.select_related('parcel').all()
    serializer_class = VerificationSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['parcel__parcel_id', 'requested_by', 'verifier', 'status']
    ordering_fields = ['created_at', 'status']
    ordering = ['-created_at']

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    def perform_update(self, serializer):
        # Auto-stamp resolved_at when status changes to verified/rejected
        instance = serializer.save()
        if instance.status in ('verified', 'rejected') and not instance.resolved_at:
            instance.resolved_at = timezone.now()
            instance.save(update_fields=['resolved_at'])


class DisputeViewSet(viewsets.ModelViewSet):
    """CRUD for land disputes. Requires JWT authentication."""
    queryset = Dispute.objects.select_related('parcel').all()
    serializer_class = DisputeSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['parcel__parcel_id', 'claimant_name', 'status']
    ordering_fields = ['filed_at', 'status']
    ordering = ['-filed_at']

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    def perform_update(self, serializer):
        instance = serializer.save()
        if instance.status == 'resolved' and not instance.resolved_at:
            instance.resolved_at = timezone.now()
            instance.save(update_fields=['resolved_at'])

        # Sync parcel status when dispute is resolved
        if instance.status == 'resolved':
            parcel = instance.parcel
            # Only clear disputed flag if no other open disputes remain
            open_count = Dispute.objects.filter(
                parcel=parcel
            ).exclude(id=instance.id).exclude(status='resolved').count()
            if open_count == 0 and parcel.status == 'disputed':
                parcel.status = 'verified'
                parcel.last_action = 'Dispute Resolved'
                parcel.save(update_fields=['status', 'last_action', 'updated_at'])


class SmartContractEventViewSet(viewsets.ModelViewSet):
    """CRUD for smart contract events. Requires JWT authentication."""
    queryset = SmartContractEvent.objects.select_related('parcel').all()
    serializer_class = SmartContractEventSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['contract_id', 'event_type', 'parcel__parcel_id', 'parcel_id_ref', 'transaction_hash']
    ordering_fields = ['created_at', 'block_number']
    ordering = ['-created_at']

    def get_queryset(self):
        qs = super().get_queryset()
        event_type = self.request.query_params.get('event_type')
        if event_type:
            qs = qs.filter(event_type=event_type)
        return qs


def _normalize_hash(value):
    """Strip 0x prefix and lowercase for consistent comparison."""
    if not value:
        return ''
    return value.strip().lower().removeprefix('0x')


@api_view(['POST'])
@permission_classes([AllowAny])
def verify_document(request):
    """
    Public verification endpoint — Phase 2 of the DLVS flow.

    A buyer (e.g. Abel) uploads a seller's certificate; the frontend hashes the
    file and POSTs here. We compare against the Ministry-registered fingerprint
    stored when the title was anchored on-chain (Phase 1).

    POST /api/verify/
    Body: { "parcel_id": "SL-2940", "document_hash": "abc123..." }
    """
    parcel_id = (request.data.get('parcel_id') or '').strip()
    document_hash = _normalize_hash(request.data.get('document_hash'))

    if not parcel_id:
        return Response(
            {'detail': 'parcel_id is required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not document_hash:
        return Response(
            {'detail': 'document_hash is required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        parcel = LandParcel.objects.get(parcel_id=parcel_id)
    except LandParcel.DoesNotExist:
        return Response({
            'verified': False,
            'status': 'not_found',
            'message': 'No registered record found for this parcel ID. The title may never have been anchored by the Ministry.',
            'parcel_id': parcel_id,
        })

    stored_hash = _normalize_hash(parcel.blockchain_hash)
    if not stored_hash:
        return Response({
            'verified': False,
            'status': 'not_registered',
            'message': 'This parcel exists but has no certificate fingerprint on the ledger yet. Contact the Ministry of Lands.',
            'parcel_id': parcel.parcel_id,
            'owner_name': parcel.owner_name,
            'location': parcel.location,
            'parcel_status': parcel.status,
        })

    if document_hash == stored_hash:
        return Response({
            'verified': True,
            'status': 'match',
            'message': 'Certificate fingerprint matches the Ministry-registered record. Safe to proceed with due diligence.',
            'parcel_id': parcel.parcel_id,
            'owner_name': parcel.owner_name,
            'location': parcel.location,
            'parcel_status': parcel.status,
            'registered_at': parcel.registered_at,
            'ledger_hash': parcel.blockchain_hash,
            'ipfs_cid': parcel.ipfs_cid,
            'ipfs_url': parcel.ipfs_url,
            'chain_tx_hash': parcel.chain_tx_hash,
        })

    return Response({
        'verified': False,
        'status': 'mismatch',
        'message': 'Document fingerprint does NOT match the ledger. This may indicate a forged, altered, or outdated certificate.',
        'parcel_id': parcel.parcel_id,
        'owner_name': parcel.owner_name,
        'location': parcel.location,
        'parcel_status': parcel.status,
    })
