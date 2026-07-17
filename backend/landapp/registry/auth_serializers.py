from rest_framework_simplejwt.serializers import TokenObtainPairSerializer


class DLVSTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Extends the default JWT payload with user details the frontend needs:
    - username
    - full_name  (first + last name)
    - is_staff   (used to determine admin access level)
    - is_superuser
    """

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['full_name'] = f'{user.first_name} {user.last_name}'.strip() or user.username
        token['is_staff'] = user.is_staff
        token['is_superuser'] = user.is_superuser
        return token
