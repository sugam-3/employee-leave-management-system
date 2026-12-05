import csv

from django.http import HttpResponse
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsHRAdmin
from leaves.serializers import person_name
from leaves.services import money

from . import services
from .dashboard import build_dashboard
from .serializers import ReportFilterSerializer

CSV_HEADERS = [
    "Application ID", "Employee code", "Employee", "Department", "Leave type", "Pay",
    "Start date", "End date", "Working days", "Status", "Submitted", "Reviewed by", "Reviewed at",
]


def parse_filters(request):
    serializer = ReportFilterSerializer(data=request.query_params)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    return services.ReportFilters(
        start_date=data["start_date"],
        end_date=data["end_date"],
        department=data.get("department"),
        leave_type=data.get("leave_type"),
        status=data.get("status"),
    )


def local_text(moment):
    return timezone.localtime(moment).strftime("%Y-%m-%d %H:%M") if moment else ""


class DashboardView(APIView):
    """The numbers for the logged-in person's dashboard cards (shape depends on the role)."""

    def get(self, request):
        return Response(build_dashboard(request.user, timezone.localdate()))


class ReportViewSet(viewsets.ViewSet):
    permission_classes = [IsHRAdmin]

    @action(detail=False, methods=["get"])
    def overview(self, request):
        return Response(services.overview(parse_filters(request), timezone.localdate()))

    @action(detail=False, methods=["get"])
    def monthly(self, request):
        return Response(services.monthly(parse_filters(request)))

    @action(detail=False, methods=["get"])
    def department(self, request):
        return Response(services.department_report(parse_filters(request)))

    @action(detail=False, methods=["get"], url_path="leave-types")
    def leave_types(self, request):
        return Response(services.leave_type_report(parse_filters(request)))

    @action(detail=False, methods=["get"])
    def export(self, request):
        """CSV download of the matching applications (all statuses unless you filter by one)."""
        filters = parse_filters(request)
        queryset = (
            services.applications(filters)
            .select_related("employee__department", "leave_type", "reviewed_by__employee")
            .order_by("start_date", "employee__full_name")
        )

        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="leave-report-{timezone.localdate()}.csv"'
        response.write("\ufeff")  # lets Excel recognise the UTF-8 encoding
        writer = csv.writer(response)
        writer.writerow(CSV_HEADERS)
        for application in queryset:
            employee = application.employee
            cells = [
                application.id,
                employee.employee_code,
                employee.full_name,
                employee.department.name,
                application.leave_type.name,
                "Paid" if application.leave_type.is_paid else "Unpaid",
                application.start_date.isoformat(),
                application.end_date.isoformat(),
                money(application.total_days),
                application.get_status_display(),
                local_text(application.created_at),
                person_name(application.reviewed_by) or "",
                local_text(application.reviewed_at),
            ]
            writer.writerow([services.csv_safe(cell) for cell in cells])  # no reasons are ever exported
        return response