from django.core.exceptions import ValidationError as DjangoValidationError
from django.conf import settings
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .authentication import CsrfEnforcedMixin
from .serializers import (
    ChangePasswordSerializer,
    CurrentUserSerializer,
    ForgotPasswordSerializer,
    LoginSerializer,
    ResetPasswordSerializer,
)
from .services import (
    InvalidResetToken,
    SessionExpired,
    blacklist_refresh_token,
    clear_auth_cookies,
    request_password_reset,
    reset_password,
    revoke_all_refresh_tokens,
    rotate_refresh_token,
    set_auth_cookies,
)
from .throttles import (
    LoginRateThrottle,
    PasswordResetConfirmRateThrottle,
    PasswordResetRateThrottle,
)


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    """GET this once when the app starts; it makes Django set the 'csrftoken' cookie."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"detail": "CSRF cookie set."})


class LoginView(CsrfEnforcedMixin, APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]

        user.last_login = timezone.now()
        user.save(update_fields=["last_login"])

        # Tokens go ONLY into HttpOnly cookies, never into the response body
        response = Response({"user": CurrentUserSerializer(user).data})
        set_auth_cookies(response, RefreshToken.for_user(user))
        return response


class RefreshView(CsrfEnforcedMixin, APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            user, new_refresh = rotate_refresh_token(
                request.COOKIES.get(settings.AUTH_COOKIE_REFRESH)
            )
        except SessionExpired:
            response = Response(
                {"detail": "Your session has expired. Please sign in again."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            clear_auth_cookies(response)
            return response

        response = Response({"user": CurrentUserSerializer(user).data})
        set_auth_cookies(response, new_refresh)
        return response


class LogoutView(CsrfEnforcedMixin, APIView):
    authentication_classes = []
    permission_classes = [AllowAny]  # works even when the access token has already expired

    def post(self, request):
        blacklist_refresh_token(request.COOKIES.get(settings.AUTH_COOKIE_REFRESH))
        response = Response(status=status.HTTP_204_NO_CONTENT)
        clear_auth_cookies(response)
        return response


class MeView(APIView):
    """Default permission (IsAuthenticated) applies."""

    def get(self, request):
        return Response(CurrentUserSerializer(request.user).data)


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])

        # Sign out every other device, then keep this one logged in with fresh tokens
        revoke_all_refresh_tokens(user)
        response = Response({"detail": "Your password has been changed."})
        set_auth_cookies(response, RefreshToken.for_user(user))
        return response


class ForgotPasswordView(CsrfEnforcedMixin, APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request_password_reset(serializer.validated_data["email"])
        # Always the same answer, so nobody can discover which emails are registered
        return Response(
            {"detail": "If an account with that email exists, a password reset link has been sent."}
        )


class ResetPasswordView(CsrfEnforcedMixin, APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetConfirmRateThrottle]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            reset_password(
                serializer.validated_data["token"], serializer.validated_data["new_password"]
            )
        except InvalidResetToken:
            return Response(
                {"token": ["This reset link is invalid or has expired. Please request a new one."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except DjangoValidationError as exc:
            return Response({"new_password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"detail": "Your password has been reset. You can now sign in."})