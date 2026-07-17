from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    LandParcelViewSet,
    VerificationViewSet,
    DisputeViewSet,
    SmartContractEventViewSet,
    verify_document,
)

router = DefaultRouter()
router.register(r'parcels', LandParcelViewSet, basename='parcel')
router.register(r'verifications', VerificationViewSet, basename='verification')
router.register(r'disputes', DisputeViewSet, basename='dispute')
router.register(r'contracts', SmartContractEventViewSet, basename='contract')

urlpatterns = [
    path('verify/', verify_document, name='verify-document'),
    path('', include(router.urls)),
]
