from django.conf import settings
from django.contrib import admin
from django.db import connection
from django.http import JsonResponse
from django.urls import include, path
import logging


def health(request):
    """Simple endpoint to confirm the API is running and can reach PostgreSQL."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        database = "connected"
    except Exception:
        # Never show the real error to visitors, but do write it to the server log so we can fix it.
        logging.getLogger(__name__).exception("Health check: the database is unreachable")
        database = "unavailable"
    status_code = 200 if database == "connected" else 503
    return JsonResponse({"status": "ok", "database": database}, status=status_code)


# Uploaded leave documents are deliberately NOT served from a /media/ URL.
# They are private and only available through the permission-checked
# /api/v1/leave-applications/{id}/attachment/ endpoint.
urlpatterns = [
    path("api/v1/health/", health),
    path("api/v1/auth/", include("accounts.urls")),
    path("api/v1/", include("employees.urls")),
    path("api/v1/", include("departments.urls")),
    path("api/v1/", include("leaves.urls")),
    path("api/v1/", include("notifications.urls")),
    path("api/v1/", include("reports.urls")),
]

if settings.ENABLE_ADMIN:  # off by default outside development
    urlpatterns.insert(0, path("admin/", admin.site.urls))