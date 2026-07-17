"""
URL configuration for landapp project.
"""

from django.contrib import admin
from django.urls import path, include
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView


@api_view(['GET'])
@permission_classes([AllowAny])
def api_root(request):
    """Public API index — lists available endpoints."""
    return Response({
        'auth': {
            'login':   request.build_absolute_uri('/api/auth/login/'),
            'refresh': request.build_absolute_uri('/api/auth/refresh/'),
        },
        'parcels':       request.build_absolute_uri('/api/parcels/'),
        'verifications': request.build_absolute_uri('/api/verifications/'),
        'disputes':      request.build_absolute_uri('/api/disputes/'),
        'contracts':     request.build_absolute_uri('/api/contracts/'),
        'verify':        request.build_absolute_uri('/api/verify/'),
        'stats':         request.build_absolute_uri('/api/parcels/stats/'),
        'admin':         request.build_absolute_uri('/admin/'),
    })


urlpatterns = [
    path('admin/', admin.site.urls),

    # ── JWT Auth endpoints (public — no token required) ───────────────────────
    path('api/auth/login/',   TokenObtainPairView.as_view(),  name='token_obtain_pair'),
    path('api/auth/refresh/', TokenRefreshView.as_view(),     name='token_refresh'),

    # ── Registry REST API (protected — requires Bearer token) ─────────────────
    path('api/', include('registry.urls')),

    # ── API root ──────────────────────────────────────────────────────────────
    path('', api_root, name='api-root'),
]
