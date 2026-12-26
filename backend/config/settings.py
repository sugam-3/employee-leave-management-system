"""
Django settings for the Employee Leave Management System (ELMS).

Sensitive values (secret key, DB password, email credentials) come from
backend/.env, so they never appear in the code or on GitHub.
See .env.example (development) and .env.production.example (production).
"""
import os
import sys
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

from config.db_url import database_from_url

BASE_DIR = Path(__file__).resolve().parent.parent

# Load variables from backend/.env into the environment
load_dotenv(BASE_DIR / ".env")


def env_bool(name, default):
    return os.getenv(name, str(default)) == "True"


def env_list(name, default=""):
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


# True while running `python manage.py test`. Tests must behave the same on every computer,
# so the HTTPS-only production settings below are never applied to them.
TESTING = len(sys.argv) > 1 and sys.argv[1] == "test"

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
DEBUG = env_bool("DJANGO_DEBUG", False)
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")
# Render tells every service its own address (for example elms-api.onrender.com) in this variable
if os.getenv("RENDER_EXTERNAL_HOSTNAME"):
    ALLOWED_HOSTS.append(os.environ["RENDER_EXTERNAL_HOSTNAME"])

# The Django admin site is a developer tool. Keep it off in production unless you really need it.
ENABLE_ADMIN = env_bool("ENABLE_ADMIN", DEBUG)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",  # lets us invalidate tokens on logout
    "corsheaders",
    "django_filters",
    # Our apps
    "accounts",
    "employees",
    "departments",
    "leaves",
    "notifications",
    "reports",
    "filestore",  # keeps uploaded files in the database when FILE_STORAGE=database
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",  # must be above CommonMiddleware
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

# Serves the Django admin's static files in production (pip install whitenoise, USE_WHITENOISE=True)
if env_bool("USE_WHITENOISE", False):
    MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# ---- Database (PostgreSQL) ----
# Hosted setups (Render + Neon) give ONE connection string, DATABASE_URL. Docker and local setups keep using
# the separate DB_* variables. Tests never read DATABASE_URL, so running them can never touch a real database.
if os.getenv("DATABASE_URL") and not TESTING:
    _database = database_from_url(os.environ["DATABASE_URL"])
else:
    _database = {
        "NAME": os.environ["DB_NAME"],
        "USER": os.environ["DB_USER"],
        "PASSWORD": os.environ["DB_PASSWORD"],
        "HOST": os.getenv("DB_HOST", "localhost"),
        "PORT": os.getenv("DB_PORT", "5432"),
    }
    if os.getenv("DB_SSLMODE"):
        _database["OPTIONS"] = {"sslmode": os.environ["DB_SSLMODE"]}

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        **_database,
        "CONN_MAX_AGE": int(os.getenv("DB_CONN_MAX_AGE", "60")),  # reuse connections for a minute
        "CONN_HEALTH_CHECKS": True,  # drop a connection the database has closed (Neon sleeps when idle)
    }
}

# ---- Custom user model (must be set before the first migration) ----
AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = os.getenv("DJANGO_TIME_ZONE", "UTC")
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"  # `python manage.py collectstatic` copies files here
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"  # private uploads; never served directly (see config/urls.py)

# ---- Where uploaded leave documents are kept ----
# "filesystem": the media/ folder (local development, Docker, a server with a permanent disk).
# "database":   inside PostgreSQL. Use this on free hosts whose disk is wiped on every restart.
FILE_STORAGE = "filesystem" if TESTING else os.getenv("FILE_STORAGE", "filesystem")
if FILE_STORAGE not in ("filesystem", "database"):
    raise ImproperlyConfigured("FILE_STORAGE must be 'filesystem' or 'database'.")

STORAGES = {
    "default": {
        "BACKEND": (
            "filestore.storage.DatabaseStorage"
            if FILE_STORAGE == "database"
            else "django.core.files.storage.FileSystemStorage"
        ),
    },
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ---- Django REST Framework ----
REST_FRAMEWORK = {
    # Reads the JWT from an HttpOnly cookie and enforces CSRF (see accounts/authentication.py)
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "accounts.authentication.CookieJWTAuthentication",
    ),
    # Secure by default: every endpoint needs a logged-in user
    # unless we explicitly say otherwise (e.g. the login endpoint).
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 10,
    # A global safety net against hammering the API. Views that set their own
    # throttle_classes (login, password reset) use the stricter rates below.
    "DEFAULT_THROTTLE_CLASSES": (
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/min",
        "user": "600/min",
        "login": "10/min",
        "password_reset": "5/hour",
        "password_reset_confirm": "20/hour",
    },
    # How many reverse proxies sit in front of Django. 0 means "trust only the real connection
    # address". Never leave this unset: DRF would then believe the browser's X-Forwarded-For header,
    # which lets an attacker dodge rate limits by faking it.
    "NUM_PROXIES": int(os.getenv("NUM_PROXIES", "0")),
}

# ---- JWT ----
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=1),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# ---- Auth cookies ----
AUTH_COOKIE_ACCESS = "elms_access"
AUTH_COOKIE_REFRESH = "elms_refresh"
# The refresh cookie is only sent to the auth endpoints, never to normal API calls.
AUTH_COOKIE_REFRESH_PATH = "/api/v1/auth/"
AUTH_COOKIE_SAMESITE = "Lax"
# True in production (HTTPS only). Set AUTH_COOKIE_SECURE=False in .env for local http://localhost.
AUTH_COOKIE_SECURE = False if TESTING else env_bool("AUTH_COOKIE_SECURE", not DEBUG)

# ---- CORS and CSRF: which frontend addresses may call this API ----
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", "http://localhost:5173")
CORS_ALLOW_CREDENTIALS = True  # allow the browser to send cookies to the API
CSRF_TRUSTED_ORIGINS = CORS_ALLOWED_ORIGINS
CSRF_COOKIE_SECURE = AUTH_COOKIE_SECURE
CSRF_COOKIE_SAMESITE = AUTH_COOKIE_SAMESITE
# CSRF_COOKIE_HTTPONLY must stay False: the frontend has to read it to copy it into a header.
# When the website and the API are on different subdomains (sugamluitel.com.np and api.sugamluitel.com.np),
# set CSRF_COOKIE_DOMAIN=.sugamluitel.com.np so the website's JavaScript can read the cookie the API sets.
# The login cookies stay private to the API host. Leave it unset for localhost and Docker.
CSRF_COOKIE_DOMAIN = os.getenv("CSRF_COOKIE_DOMAIN") or None
SESSION_COOKIE_SECURE = AUTH_COOKIE_SECURE

# ---- Transport and browser security (driven by .env so development stays easy) ----
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
# Redirect plain http:// to https://. On by default when DEBUG is off, never during tests.
SECURE_SSL_REDIRECT = False if TESTING else env_bool("SECURE_SSL_REDIRECT", not DEBUG)
# Start at 0, and raise to 31536000 (one year) once you are sure HTTPS works everywhere.
SECURE_HSTS_SECONDS = 0 if TESTING else int(os.getenv("SECURE_HSTS_SECONDS", "0"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = SECURE_HSTS_SECONDS > 0
if env_bool("BEHIND_PROXY", False):
    # The proxy (nginx, a load balancer) terminates HTTPS and tells Django through this header
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# ---- Password reset by email ----
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
PASSWORD_RESET_TOKEN_MINUTES = int(os.getenv("PASSWORD_RESET_TOKEN_MINUTES", "20"))
PASSWORD_RESET_MAX_PER_HOUR = int(os.getenv("PASSWORD_RESET_MAX_PER_HOUR", "3"))

# Development prints emails to the console. For production on a host that blocks SMTP (such as free Render),
# use EMAIL_BACKEND=config.email_backend.ResendEmailBackend with RESEND_API_KEY. Otherwise use SMTP below.
EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend")
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")
EMAIL_HOST = os.getenv("EMAIL_HOST", "")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "ELMS <no-reply@example.com>")

# ---- Logging: everything goes to the console (the server or container collects it) ----
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"simple": {"format": "%(asctime)s %(levelname)s %(name)s: %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "simple"}},
    "root": {"handlers": ["console"], "level": os.getenv("LOG_LEVEL", "INFO")},
    "loggers": {"django.request": {"handlers": ["console"], "level": "WARNING", "propagate": False}},
}