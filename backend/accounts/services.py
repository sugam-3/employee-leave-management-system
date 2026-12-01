import hashlib
import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.token_blacklist.models import (
    BlacklistedToken,
    OutstandingToken,
)
from rest_framework_simplejwt.tokens import RefreshToken

from .models import PasswordResetToken, User

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------- cookies ---
def set_auth_cookies(response, refresh):
    """Put the access and refresh tokens into HttpOnly cookies on the response."""
    access = refresh.access_token
    response.set_cookie(
        settings.AUTH_COOKIE_ACCESS,
        str(access),
        max_age=int(api_settings.ACCESS_TOKEN_LIFETIME.total_seconds()),
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        path="/",
    )
    response.set_cookie(
        settings.AUTH_COOKIE_REFRESH,
        str(refresh),
        max_age=int(api_settings.REFRESH_TOKEN_LIFETIME.total_seconds()),
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        path=settings.AUTH_COOKIE_REFRESH_PATH,
    )


def clear_auth_cookies(response):
    response.delete_cookie(
        settings.AUTH_COOKIE_ACCESS, path="/", samesite=settings.AUTH_COOKIE_SAMESITE
    )
    response.delete_cookie(
        settings.AUTH_COOKIE_REFRESH,
        path=settings.AUTH_COOKIE_REFRESH_PATH,
        samesite=settings.AUTH_COOKIE_SAMESITE,
    )


# ----------------------------------------------------------------- tokens ---
class SessionExpired(Exception):
    """The refresh token is missing, invalid, expired, blacklisted or the user is inactive."""


def rotate_refresh_token(raw_token):
    """
    Validate a refresh token, blacklist it (so it can never be used again) and
    return (user, new_refresh_token).
    """
    if not raw_token:
        raise SessionExpired
    try:
        old = RefreshToken(raw_token)  # checks signature, expiry and the blacklist
    except TokenError as exc:
        raise SessionExpired from exc

    user = User.objects.filter(
        pk=old.get(api_settings.USER_ID_CLAIM), is_active=True
    ).first()
    if user is None:
        raise SessionExpired

    old.blacklist()
    return user, RefreshToken.for_user(user)


def blacklist_refresh_token(raw_token):
    """Best-effort invalidation used by logout."""
    if not raw_token:
        return
    try:
        RefreshToken(raw_token).blacklist()
    except TokenError:
        pass


def revoke_all_refresh_tokens(user):
    """Sign the user out everywhere (used after a password change or reset)."""
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)


# --------------------------------------------------------- password reset ---
class InvalidResetToken(Exception):
    """The reset token does not exist, was used, has expired or the user is inactive."""


def hash_token(raw_token):
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def request_password_reset(email):
    """
    Create a one-time token and email a reset link. Does nothing (silently) when
    the account does not exist, is inactive, or asked too often, so the caller
    can always give the same answer and never reveals which emails exist.
    """
    user = User.objects.filter(email=email.strip().lower(), is_active=True).first()
    if user is None:
        return

    now = timezone.now()
    recent = PasswordResetToken.objects.filter(
        user=user, created_at__gte=now - timedelta(hours=1)
    ).count()
    if recent >= settings.PASSWORD_RESET_MAX_PER_HOUR:
        return

    raw_token = secrets.token_urlsafe(32)
    with transaction.atomic():
        # A new request cancels any older unused link
        PasswordResetToken.objects.filter(user=user, used_at__isnull=True).update(used_at=now)
        PasswordResetToken.objects.create(
            user=user,
            token_hash=hash_token(raw_token),  # only the hash is stored
            expires_at=now + timedelta(minutes=settings.PASSWORD_RESET_TOKEN_MINUTES),
        )

    link = f"{settings.FRONTEND_URL}/reset-password?token={raw_token}"
    message = (
        "Hello,\n\n"
        "We received a request to reset your ELMS password. Open the link below to "
        f"choose a new one. The link works once and expires in {settings.PASSWORD_RESET_TOKEN_MINUTES} minutes.\n\n"
        f"{link}\n\n"
        "If you did not request this, you can ignore this email; your password will not change."
    )
    try:
        send_mail("Reset your ELMS password", message, settings.DEFAULT_FROM_EMAIL, [user.email])
    except Exception:
        # Do not tell the caller: that would reveal that the account exists.
        logger.exception("Could not send password reset email")


def reset_password(raw_token, new_password):
    """Validate the token, set the new password and consume the token (all or nothing)."""
    with transaction.atomic():
        token = (
            PasswordResetToken.objects.select_for_update()
            .select_related("user")
            .filter(token_hash=hash_token(raw_token))
            .first()
        )
        if token is None or not token.is_usable or not token.user.is_active:
            raise InvalidResetToken

        user = token.user
        validate_password(new_password, user)  # raises Django ValidationError if too weak
        user.set_password(new_password)
        user.save(update_fields=["password"])

        PasswordResetToken.objects.filter(user=user, used_at__isnull=True).update(
            used_at=timezone.now()
        )
        revoke_all_refresh_tokens(user)
    return user