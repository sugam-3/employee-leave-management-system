import calendar as calendar_module
from datetime import date

from django.db.models import Q
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsHRAdmin, IsManager
from config.pagination import StandardPagination
from django_filters import rest_framework as filters

from .calendar_serializers import HolidaySerializer
from .models import Holiday, LeaveApplication, OrganizationSettings
from .services import money

Status = LeaveApplication.Status


# --------------------------------------------------------------- holidays ---
class HolidayFilter(filters.FilterSet):
    year = filters.NumberFilter(field_name="date__year")
    from_date = filters.DateFilter(field_name="date", lookup_expr="gte")
    to_date = filters.DateFilter(field_name="date", lookup_expr="lte")

    class Meta:
        model = Holiday
        fields = []


class HolidayViewSet(viewsets.ModelViewSet):
    queryset = Holiday.objects.all()
    serializer_class = HolidaySerializer
    pagination_class = StandardPagination
    filterset_class = HolidayFilter
    search_fields = ["name", "description"]
    ordering_fields = ["date", "name"]
    ordering = ["date"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated()]
        return [IsHRAdmin()]


# --------------------------------------------------------------- calendar ---
def _number(request, name, default=None):
    raw = request.query_params.get(name)
    if raw in (None, ""):
        return default
    try:
        return int(raw)
    except ValueError:
        raise ValidationError({name: ["Must be a number."]})


def _month_window(request):
    today = date.today()
    year = _number(request, "year", today.year)
    month = _number(request, "month", today.month)
    if not (2000 <= year <= 2100 and 1 <= month <= 12):
        raise ValidationError({"month": ["Choose a month from 1 to 12 and a year from 2000 to 2100."]})
    last_day = calendar_module.monthrange(year, month)[1]
    return year, month, date(year, month, 1), date(year, month, last_day)


def _event(application):
    """One calendar entry. It deliberately has no leave reason: reasons are private."""
    return {
        "id": application.id,
        "employee": {"id": application.employee_id, "full_name": application.employee.full_name},
        "leave_type": {"id": application.leave_type_id, "name": application.leave_type.name},
        "start_date": application.start_date.isoformat(),
        "end_date": application.end_date.isoformat(),
        "total_days": money(application.total_days),
        "status": application.status,
    }


def _calendar_response(request, queryset):
    year, month, start, end = _month_window(request)
    leave_type = _number(request, "leave_type")
    if leave_type is not None:
        queryset = queryset.filter(leave_type_id=leave_type)

    events = (
        queryset.filter(start_date__lte=end, end_date__gte=start)  # overlaps this month
        .select_related("employee", "leave_type")
        .order_by("start_date", "employee__full_name")
    )
    working_days = set(OrganizationSettings.load().working_days)
    holidays = Holiday.objects.filter(date__range=(start, end))
    return Response(
        {
            "year": year,
            "month": month,
            "weekly_off_days": [day for day in range(7) if day not in working_days],
            "holidays": HolidaySerializer(holidays, many=True).data,
            "events": [_event(application) for application in events],
        }
    )


class CalendarViewSet(viewsets.ViewSet):
    def get_permissions(self):
        if self.action == "team":
            return [IsManager()]
        if self.action == "organization":
            return [IsHRAdmin()]
        return [IsAuthenticated()]

    @action(detail=False, methods=["get"])
    def my(self, request):
        """Your own leave: approved, plus pending so you can see what is still waiting."""
        queryset = LeaveApplication.objects.filter(
            employee__user=request.user, status__in=[Status.APPROVED, Status.PENDING]
        )
        return _calendar_response(request, queryset)

    @action(detail=False, methods=["get"])
    def team(self, request):
        """Approved leave of your direct reports, plus your own."""
        queryset = LeaveApplication.objects.filter(status=Status.APPROVED).filter(
            Q(employee__manager__user=request.user) | Q(employee__user=request.user)
        )
        return _calendar_response(request, queryset)

    @action(detail=False, methods=["get"])
    def organization(self, request):
        """Approved leave of everyone (HR only), optionally for one department."""
        queryset = LeaveApplication.objects.filter(status=Status.APPROVED)
        department = _number(request, "department")
        if department is not None:
            queryset = queryset.filter(employee__department_id=department)
        return _calendar_response(request, queryset)