from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    LandParcelViewSet,
    VerificationViewSet,
    DisputeViewSet,
    SmartContractEventViewSet,
    verify_document,
)
from .wallet_auth import wallet_nonce, wallet_verify
from .issuance import (
    issue_certificate,
    anchor_certificate,
    share_certificate,
    certificate_public,
)

from .owner_auth import owner_login, link_wallet, owner_me

router = DefaultRouter()
router.register(r'parcels',       LandParcelViewSet,         basename='parcel')
router.register(r'verifications', VerificationViewSet,       basename='verification')
router.register(r'disputes',      DisputeViewSet,            basename='dispute')
router.register(r'contracts',     SmartContractEventViewSet, basename='contract')

urlpatterns = [
    path('verify/',                   verify_document,    name='verify-document'),
    path('auth/wallet/nonce/',        wallet_nonce,       name='wallet-nonce'),
    path('auth/wallet/verify/',       wallet_verify,      name='wallet-verify'),
    path('auth/owner/login/',         owner_login,        name='owner-login'),
    path('auth/owner/link-wallet/',   link_wallet,        name='owner-link-wallet'),
    path('owner/me/',                 owner_me,           name='owner-me'),
    path('certificates/issue/',              issue_certificate,  name='certificate-issue'),
    path('certificates/<str:parcel_id>/anchor/', anchor_certificate, name='certificate-anchor'),
    path('certificates/<str:parcel_id>/share/', share_certificate,  name='certificate-share'),
    path('certificates/<str:parcel_id>/public/', certificate_public, name='certificate-public'),
    path('', include(router.urls)),
]
