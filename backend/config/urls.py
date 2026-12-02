from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.db import connection
from django.http import JsonResponse
from django.urls import include, path


def health(request):
    """Simple endpoint to confirm the API is running and can reach PostgreSQL."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        database = "connected"
    except Exception:
        # Never leak the real error message to the outside world.
        database = "unavailable"
    status_code = 200 if database == "connected" else 503
    return JsonResponse({"status": "ok", "database": database}, status=status_code)


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", health),
    path("api/v1/auth/", include("accounts.urls")),
    path("api/v1/", include("employees.urls")),
    path("api/v1/", include("departments.urls")),
]

# Serve uploaded files only during development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)