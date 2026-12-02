from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError

from accounts.permissions import IsHRAdmin
from config.pagination import StandardPagination
from employees.models import Employee
from employees.serializers import EmployeeSerializer

from .models import Department
from .serializers import DepartmentSerializer
from .services import deactivation_blocker


class DepartmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsHRAdmin]
    serializer_class = DepartmentSerializer
    pagination_class = StandardPagination
    filterset_fields = ["is_active"]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "created_at"]
    ordering = ["name"]

    def get_queryset(self):
        return Department.objects.annotate(
            active_employee_count=Count("employees", filter=Q(employees__user__is_active=True))
        )

    def perform_destroy(self, instance):
        """DELETE deactivates the department; it is never removed from the database."""
        blocker = deactivation_blocker(instance)
        if blocker:
            raise ValidationError({"detail": blocker})
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])

    @action(detail=True, methods=["get"])
    def employees(self, request, pk=None):
        """GET /departments/{id}/employees/ - everyone who belongs to this department."""
        department = get_object_or_404(Department, pk=pk)
        queryset = Employee.objects.select_related("user", "department", "manager").filter(
            department=department
        )
        is_active = request.query_params.get("is_active")
        if is_active in ("true", "false"):
            queryset = queryset.filter(user__is_active=(is_active == "true"))
        page = self.paginate_queryset(queryset.order_by("full_name"))
        return self.get_paginated_response(EmployeeSerializer(page, many=True).data)