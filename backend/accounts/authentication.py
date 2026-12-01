from django.conf import settings
from rest_framework import exceptions
from rest_framework.authentication import CSRFCheck
from rest_framework_simplejwt.authentication import JWTAuthentication


def enforce_csrf(request):
    """
    Reject unsafe requests (POST, PUT, PATCH, DELETE) that do not carry a valid
    CSRF token. Safe requests (GET, HEAD, OPTIONS) always pass.
    """
    check = CSRFCheck(lambda req: None)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise exceptions.PermissionDenied("CSRF validation failed.")


class CsrfEnforcedMixin:
    """
    Add to public views that change state (login, logout, refresh, ...).
    Authenticated views get the same protection from CookieJWTAuthentication.
    """

    def initial(self, request, *args, **kwargs):
        enforce_csrf(request)
        super().initial(request, *args, **kwargs)


class CookieJWTAuthentication(JWTAuthentication):
    """Authenticate from the HttpOnly access-token cookie instead of a header."""

    def authenticate(self, request):
        raw_token = request.COOKIES.get(settings.AUTH_COOKIE_ACCESS)
        if not raw_token:
            return None  # not logged in; permission classes decide what happens next
        validated_token = self.get_validated_token(raw_token)  # raises 401 if invalid/expired
        user = self.get_user(validated_token)  # raises 401 if the user is inactive
        enforce_csrf(request)  # cookies are sent automatically, so CSRF must be checked
        return user, validated_token