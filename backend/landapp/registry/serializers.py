from rest_framework import serializers
from .models import LandParcel, Verification, Dispute, SmartContractEvent


class VerificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Verification
        fields = [
            'id', 'parcel', 'requested_by', 'verifier',
            'status', 'notes', 'blockchain_tx',
            'created_at', 'resolved_at',
        ]
        read_only_fields = ['id', 'created_at']


class DisputeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Dispute
        fields = [
            'id', 'parcel', 'claimant_name', 'claimant_did',
            'description', 'evidence_hash', 'status',
            'resolution_notes', 'filed_at', 'resolved_at',
        ]
        read_only_fields = ['id', 'filed_at']


class SmartContractEventSerializer(serializers.ModelSerializer):
    event_type_display = serializers.CharField(source='get_event_type_display', read_only=True)

    class Meta:
        model = SmartContractEvent
        fields = [
            'id', 'contract_id', 'event_type', 'event_type_display',
            'parcel', 'parcel_id_ref', 'block_number',
            'transaction_hash', 'payload', 'status', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class LandParcelSerializer(serializers.ModelSerializer):
    """Full parcel serializer — includes nested related records."""
    verifications    = VerificationSerializer(many=True, read_only=True)
    disputes         = DisputeSerializer(many=True, read_only=True)
    contract_events  = SmartContractEventSerializer(many=True, read_only=True)
    status_display   = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = LandParcel
        fields = [
            # Admin-filled
            'id', 'instrument_number', 'parcel_id',
            'owner_name', 'owner_email', 'owner_whatsapp',
            'district', 'chiefdom', 'locality', 'location',
            'area_sqm', 'coordinates', 'date_of_issuance',
            # System-generated
            'status', 'status_display',
            'document_hash', 'data_hash', 'blockchain_hash',
            'ipfs_cid', 'ipfs_url',
            'owner_did', 'chain_tx_hash', 'anchor_timestamp',
            'last_action', 'registered_at', 'updated_at',
            # Nested
            'verifications', 'disputes', 'contract_events',
        ]
        read_only_fields = [
            'id', 'document_hash', 'data_hash', 'blockchain_hash',
            'anchor_timestamp', 'registered_at', 'updated_at',
        ]


class LandParcelListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for list endpoints — no nested relations."""
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = LandParcel
        fields = [
            'id', 'instrument_number', 'parcel_id',
            'owner_name', 'owner_email', 'owner_whatsapp',
            'district', 'chiefdom', 'locality', 'location',
            'area_sqm', 'date_of_issuance',
            'status', 'status_display',
            'document_hash', 'data_hash', 'blockchain_hash',
            'ipfs_cid', 'ipfs_url',
            'owner_did', 'chain_tx_hash', 'anchor_timestamp',
            'last_action', 'registered_at',
        ]
        read_only_fields = [
            'id', 'document_hash', 'data_hash', 'blockchain_hash',
            'anchor_timestamp', 'registered_at',
        ]
