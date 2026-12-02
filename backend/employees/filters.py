from django_filters import rest_framework as filters

from accounts.models import User

from .models import Employee


class EmployeeFilter(filters.FilterSet):
    is_active = filters.BooleanFilter(field_name="user__is_active")
    role = filters.ChoiceFilter(field_name="user__role", choices=User.Role.choices)

    class Meta:
        model = Employee
        fields = ["department", "manager", "is_active", "role"]