from django.contrib import admin
from .models import LandParcel, Verification, Dispute, SmartContractEvent


@admin.register(LandParcel)
class LandParcelAdmin(admin.ModelAdmin):
    list_display = ['parcel_id', 'owner_name', 'location', 'status', 'blockchain_hash', 'registered_at']
    list_filter = ['status', 'registered_at']
    search_fields = ['parcel_id', 'owner_name', 'location', 'owner_did']
    ordering = ['-registered_at']
    readonly_fields = ['registered_at', 'updated_at']


@admin.register(Verification)
class VerificationAdmin(admin.ModelAdmin):
    list_display = ['parcel', 'requested_by', 'verifier', 'status', 'created_at', 'resolved_at']
    list_filter = ['status', 'created_at']
    search_fields = ['parcel__parcel_id', 'requested_by', 'verifier']
    ordering = ['-created_at']
    readonly_fields = ['created_at']


@admin.register(Dispute)
class DisputeAdmin(admin.ModelAdmin):
    list_display = ['parcel', 'claimant_name', 'status', 'filed_at', 'resolved_at']
    list_filter = ['status', 'filed_at']
    search_fields = ['parcel__parcel_id', 'claimant_name', 'claimant_did']
    ordering = ['-filed_at']
    readonly_fields = ['filed_at']


@admin.register(SmartContractEvent)
class SmartContractEventAdmin(admin.ModelAdmin):
    list_display = ['contract_id', 'event_type', 'parcel', 'block_number', 'status', 'created_at']
    list_filter = ['event_type', 'status', 'created_at']
    search_fields = ['contract_id', 'transaction_hash', 'parcel__parcel_id', 'parcel_id_ref']
    ordering = ['-created_at']
    readonly_fields = ['created_at']
