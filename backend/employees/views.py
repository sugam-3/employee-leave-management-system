from rest_framework import status, viewsets
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsHRAdmin, IsManagerOrHRAdmin
from config.pagination import StandardPagination

from .filters import EmployeeFilter
from .models import Employee
from .serializers import EmployeeSerializer, EmployeeWriteSerializer
from .services import create_employee, deactivate_employee, update_employee


class EmployeeViewSet(viewsets.ModelViewSet):
    pagination_class = StandardPagination
    filterset_class = EmployeeFilter
    search_fields = ["full_name", "employee_code", "user__email", "job_title"]
    ordering_fields = ["full_name", "employee_code", "hire_date", "department__name"]
    ordering = ["full_name"]

    def get_permissions(self):
        # Reading: HR and managers. Changing anything: HR only.
        if self.action in ("list", "retrieve"):
            return [IsManagerOrHRAdmin()]
        return [IsHRAdmin()]

    def get_queryset(self):
        queryset = Employee.objects.select_related("user", "department", "manager")
        if self.request.user.role == User.Role.MANAGER:
            # A manager only ever sees their own direct reports. Other IDs simply do not exist for them.
            queryset = queryset.filter(manager__user=self.request.user)
        return queryset

    def get_serializer_class(self):
        if self.action in ("list", "retrieve"):
            return EmployeeSerializer
        return EmployeeWriteSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        employee = create_employee(serializer.validated_data, actor=request.user)
        return Response(EmployeeSerializer(employee).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        employee = update_employee(instance, serializer.validated_data, actor=request.user)
        return Response(EmployeeSerializer(employee).data)

    def destroy(self, request, *args, **kwargs):
        """DELETE deactivates the account; the employee's history is kept."""
        deactivate_employee(self.get_object(), actor=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)