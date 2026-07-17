"""
Seed script — populates the database with sample DLVS data for development.

Run from the backend/landapp directory:
    python seed_data.py
"""

import os
import sys
import django

# Bootstrap Django outside manage.py
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'landapp.settings')
sys.path.insert(0, os.path.dirname(__file__))
django.setup()

from registry.models import LandParcel, Verification, Dispute, SmartContractEvent

# ── Clear existing seed data ──────────────────────────────────────────────────
SmartContractEvent.objects.all().delete()
Dispute.objects.all().delete()
Verification.objects.all().delete()
LandParcel.objects.all().delete()

print("Seeding land parcels...")

parcels_data = [
    dict(parcel_id='SL-2940', owner_name='Amara Okafor',   location='Freetown, Western Area',   area_sqm=450.00,  status='verified',  blockchain_hash='0x7f3a2b1c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f90',  last_action='Title Transfer'),
    dict(parcel_id='SL-1185', owner_name='Kofi Mensah',    location='Bo, Southern Province',    area_sqm=820.50,  status='pending',   blockchain_hash='0x5a9e1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f80',  last_action='Lien Registry'),
    dict(parcel_id='SL-4492', owner_name='Liam Patel',     location='Kenema, Eastern Province', area_sqm=310.75,  status='disputed',  blockchain_hash='0xccf83a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f',  last_action='Dispute Case'),
    dict(parcel_id='SL-0331', owner_name='Fatima Bangura', location='Makeni, Northern Province', area_sqm=1200.00, status='verified',  blockchain_hash='0x11aabb2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f00',  last_action='Registration'),
    dict(parcel_id='SL-0758', owner_name='Samuel Conteh',  location='Waterloo, Western Area',   area_sqm=560.25,  status='pending',   blockchain_hash='',                                                      last_action='Verification Request'),
]

parcels = [LandParcel.objects.create(**p) for p in parcels_data]
print(f"  Created {len(parcels)} parcels.")

print("Seeding verifications...")
verif_data = [
    dict(parcel=parcels[0], requested_by='Amara Okafor',   verifier='Gov Officer A', status='verified',  blockchain_tx='0xaabbcc001122'),
    dict(parcel=parcels[1], requested_by='Kofi Mensah',    verifier='',              status='pending',   blockchain_tx=''),
    dict(parcel=parcels[2], requested_by='Liam Patel',     verifier='Gov Officer B', status='rejected',  blockchain_tx='0xddeeff334455'),
    dict(parcel=parcels[3], requested_by='Fatima Bangura', verifier='Gov Officer A', status='verified',  blockchain_tx='0x112233445566'),
    dict(parcel=parcels[4], requested_by='Samuel Conteh',  verifier='',              status='pending',   blockchain_tx=''),
]
verifications = [Verification.objects.create(**v) for v in verif_data]
print(f"  Created {len(verifications)} verifications.")

print("Seeding disputes...")
dispute_data = [
    dict(parcel=parcels[2], claimant_name='Ibrahim Sesay', description='Overlapping boundary claim on eastern edge.', status='escalated'),
    dict(parcel=parcels[0], claimant_name='Old Owner Co.', description='Title issued without proper succession notice.', status='resolved', resolution_notes='Court ruled in favour of current owner.'),
]
disputes = [Dispute.objects.create(**d) for d in dispute_data]
print(f"  Created {len(disputes)} disputes.")

print("Seeding smart contract events...")
contract_data = [
    dict(contract_id='SC_LAND_7721', event_type='title_issuance',    parcel=parcels[0], parcel_id_ref='SL-2940', block_number=18294001, transaction_hash='0x7f3a2b...', status='success'),
    dict(contract_id='SC_LIEN_2933', event_type='lien_registry',     parcel=parcels[1], parcel_id_ref='SL-1185', block_number=18293982, transaction_hash='0x5a9e1b...', status='success'),
    dict(contract_id='SC_GOV_1092',  event_type='dispute_escalation', parcel=parcels[2], parcel_id_ref='SL-4492', block_number=18293125, transaction_hash='0xccf83a...', status='escalated'),
    dict(contract_id='SC_VERIF_0440', event_type='verification',     parcel=parcels[3], parcel_id_ref='SL-0331', block_number=18290050, transaction_hash='0x11aabb...', status='success'),
]
contracts = [SmartContractEvent.objects.create(**c) for c in contract_data]
print(f"  Created {len(contracts)} contract events.")

print("\nDone! Database seeded successfully.")
