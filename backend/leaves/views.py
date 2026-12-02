import os
from datetime import date
from decimal import Decimal

from django.db import transaction
from django.db.models import DecimalField, OuterRef, Prefetch, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce
from django.http import FileResponse
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import IsHRAdmin, IsManagerOrHRAdmin
from config.pagination import StandardPagination
from employees.models import Employee

from .filters import LeaveApplicationFilter, LeaveBalanceFilter
from .models import ApprovalLog, LeaveApplication, LeaveBalance, LeaveType, OrganizationSettings
from .serializers import (
    AllocateSerializer,
    LeaveApplicationCreateSerializer,
    LeaveApplicationSerializer,
    LeaveBalanceSerializer,
    LeaveBalanceUpdateSerializer,
    LeavePreviewSerializer,
    LeaveTypeSerializer,
    OrganizationSettingsSerializer,
)
from .services import (
    allocate_balances,
    cancel_leave_application,
    submit_leave_application,
    validate_leave_request,
)


def employee_of(user):
    employee = getattr(user, "employee", None)
    if employee is None:
        raise ValidationError({"detail": ["Your account has no employee profile. Please contact HR."]})
    return employee


# ------------------------------------------------------------ leave types ---
class LeaveTypeViewSet(viewsets.ModelViewSet):
    serializer_class = LeaveTypeSerializer
    pagination_class = StandardPagination
    filterset_fields = ["is_active", "is_paid"]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "annual_allowance", "created_at"]
    ordering = ["name"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated()]
        return [IsHRAdmin()]

    def get_queryset(self):
        queryset = LeaveType.objects.all()
        if self.request.user.role != User.Role.HR_ADMIN:
            queryset = queryset.filter(is_active=True)  # employees can only pick active types
        return queryset

    def perform_destroy(self, instance):
        """DELETE deactivates the type; existing applications and balances keep pointing to it."""
        instance.is_active = False
        instance.save(update_fields=["is_active"])


# ------------------------------------------------------ organization settings ---
class OrganizationSettingsView(APIView):
    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsHRAdmin()]
        return [IsAuthenticated()]

    def get(self, request):
        return Response(OrganizationSettingsSerializer(OrganizationSettings.load()).data)

    def patch(self, request):
        settings_row = OrganizationSettings.load()
        serializer = OrganizationSettingsSerializer(settings_row, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


# --------------------------------------------------------------- balances ---
def balances_queryset():
    """Balances plus, for each row, the days still waiting for approval (computed in one query)."""
    pending = (
        LeaveApplication.objects.filter(
            employee=OuterRef("employee"),
            leave_type=OuterRef("leave_type"),
            status=LeaveApplication.Status.PENDING,
            start_date__year=OuterRef("year"),
        )
        .order_by()
        .values("employee")
        .annotate(total=Sum("total_days"))
        .values("total")
    )
    decimal_field = DecimalField(max_digits=8, decimal_places=2)
    return LeaveBalance.objects.select_related("employee__department", "leave_type").annotate(
        pending_days=Coalesce(
            Subquery(pending, output_field=decimal_field),
            Value(Decimal("0.00")),
            output_field=decimal_field,
        )
    )


class LeaveBalanceViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = LeaveBalanceSerializer
    pagination_class = StandardPagination
    filterset_class = LeaveBalanceFilter
    search_fields = ["employee__full_name", "employee__employee_code"]
    ordering_fields = ["employee__full_name", "year", "leave_type__name"]
    ordering = ["employee__full_name", "leave_type__name"]

    def get_permissions(self):
        if self.action == "my":
            return [IsAuthenticated()]
        if self.action in ("partial_update", "allocate"):
            return [IsHRAdmin()]
        return [IsManagerOrHRAdmin()]

    def get_queryset(self):
        queryset = balances_queryset()
        if self.request.user.role == User.Role.MANAGER:
            queryset = queryset.filter(employee__manager__user=self.request.user)  # direct reports only
        return queryset

    @action(detail=False, methods=["get"])
    def my(self, request):
        """The logged-in person's own balances for one year (default: this year)."""
        try:
            year = int(request.query_params.get("year", date.today().year))
        except ValueError:
            raise ValidationError({"year": ["Enter a valid year."]})
        queryset = balances_queryset().filter(employee__user=request.user, year=year).order_by("leave_type__name")
        return Response(LeaveBalanceSerializer(queryset, many=True).data)

    @action(detail=False, methods=["post"])
    def allocate(self, request):
        serializer = AllocateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        active = Employee.objects.select_related("user").filter(user__is_active=True)
        if data["scope"] == "employee":
            employee = data["employee"]
            if not employee.user.is_active:
                raise ValidationError({"employee": ["This employee's account is inactive."]})
            employees = [employee]
        elif data["scope"] == "department":
            employees = list(active.filter(department=data["department"]))
        else:
            employees = list(active)

        leave_types = (
            [data["leave_type"]] if "leave_type" in data else list(LeaveType.objects.filter(is_active=True))
        )
        result = allocate_balances(
            year=data["year"],
            employees=employees,
            leave_types=leave_types,
            allocated_days=data.get("allocated_days"),
        )
        return Response(result)

    def partial_update(self, request, *args, **kwargs):
        """Adjust the allocation of one balance (HR only)."""
        with transaction.atomic():
            balance = (
                LeaveBalance.objects.select_for_update()
                .select_related("leave_type")
                .get(pk=self.get_object().pk)
            )
            serializer = LeaveBalanceUpdateSerializer(balance, data=request.data)
            serializer.is_valid(raise_exception=True)
            balance.allocated_days = serializer.validated_data["allocated_days"]
            balance.save(update_fields=["allocated_days", "updated_at"])
        return Response(LeaveBalanceSerializer(self.get_queryset().get(pk=balance.pk)).data)


# ----------------------------------------------------------- applications ---
def application_queryset():
    return LeaveApplication.objects.select_related(
        "employee__user", "employee__department", "leave_type", "reviewed_by__employee"
    ).prefetch_related(
        Prefetch("logs", queryset=ApprovalLog.objects.select_related("action_by__employee"))
    )


class LeaveApplicationViewSet(
    mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    pagination_class = StandardPagination
    filterset_class = LeaveApplicationFilter
    search_fields = ["employee__full_name", "employee__employee_code"]
    ordering_fields = ["created_at", "start_date", "status"]
    ordering = ["-created_at"]

    def get_serializer_class(self):
        if self.action == "create":
            return LeaveApplicationCreateSerializer
        if self.action == "preview":
            return LeavePreviewSerializer
        return LeaveApplicationSerializer

    def get_queryset(self):
        """Each role only ever sees what it is entitled to; other IDs simply do not exist for it."""
        user = self.request.user
        queryset = application_queryset()
        if user.role == User.Role.HR_ADMIN:
            return queryset
        if user.role == User.Role.MANAGER:
            return queryset.filter(Q(employee__user=user) | Q(employee__manager__user=user))
        return queryset.filter(employee__user=user)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        application = submit_leave_application(
            employee=employee_of(request.user), **serializer.validated_data
        )
        refreshed = application_queryset().get(pk=application.pk)
        return Response(
            LeaveApplicationSerializer(refreshed, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["post"])
    def preview(self, request):
        """Show the calculated days and balance without saving anything."""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        check = validate_leave_request(
            employee_of(request.user),
            data["leave_type"],
            data["start_date"],
            data["end_date"],
            check_attachment=False,
        )
        return Response(check.as_dict())

    @action(detail=False, methods=["get"])
    def my(self, request):
        """Only the logged-in person's own applications (even for HR)."""
        queryset = self.filter_queryset(self.get_queryset().filter(employee__user=request.user))
        page = self.paginate_queryset(queryset)
        serializer = LeaveApplicationSerializer(page, many=True, context={"request": request})
        return self.get_paginated_response(serializer.data)

    @action(detail=True, methods=["patch"])
    def cancel(self, request, pk=None):
        application = self.get_object()
        remarks = str(request.data.get("remarks", "")).strip()[:500]
        cancel_leave_application(application.pk, request.user, remarks)
        refreshed = application_queryset().get(pk=application.pk)
        return Response(LeaveApplicationSerializer(refreshed, context={"request": request}).data)

    @action(detail=True, methods=["get"])
    def attachment(self, request, pk=None):
        """Protected download of the supporting document."""
        application = self.get_object()  # 404 unless the user may see this application
        if not application.attachment:
            raise NotFound("This application has no supporting document.")
        extension = os.path.splitext(application.attachment.name)[1]
        try:
            file = application.attachment.open("rb")
        except FileNotFoundError:
            raise NotFound("The supporting document could not be found.")
        return FileResponse(
            file, as_attachment=True, filename=f"leave-{application.pk}-document{extension}"
        )