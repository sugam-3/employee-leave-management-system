from django.urls import path
from rest_framework.routers import SimpleRouter

from .approval_views import ApprovalViewSet
from .calendar_views import CalendarViewSet, HolidayViewSet
from .views import (
    LeaveApplicationViewSet,
    LeaveBalanceViewSet,
    LeaveTypeViewSet,
    OrganizationSettingsView,
)

router = SimpleRouter()
router.register("leave-types", LeaveTypeViewSet, basename="leave-type")
router.register("leave-balances", LeaveBalanceViewSet, basename="leave-balance")
router.register("leave-applications", LeaveApplicationViewSet, basename="leave-application")
router.register("approvals", ApprovalViewSet, basename="approval")
router.register("holidays", HolidayViewSet, basename="holiday")
router.register("calendar", CalendarViewSet, basename="calendar")

urlpatterns = [
    path("settings/organization/", OrganizationSettingsView.as_view(), name="organization-settings"),
    *router.urls,
]