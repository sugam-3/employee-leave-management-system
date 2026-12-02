import re

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from accounts.models import User
from departments.models import Department

from .models import Employee

PHONE_PATTERN = re.compile(r"^[0-9+()\-\s]{6,20}$")
CODE_PATTERN = re.compile(r"^[A-Z0-9\-]{2,20}$")


class EmployeeSerializer(serializers.ModelSerializer):
    """Read-only view of an employee, combining the profile and the login account."""

    email = serializers.EmailField(source="user.email", read_only=True)
    role = serializers.CharField(source="user.role", read_only=True)
    is_active = serializers.BooleanField(source="user.is_active", read_only=True)
    department = serializers.SerializerMethodField()
    manager = serializers.SerializerMethodField()

    class Meta:
        model = Employee
        fields = (
            "id", "employee_code", "full_name", "email", "phone", "role",
            "department", "job_title", "manager", "hire_date", "is_active", "created_at",
        )

    def get_department(self, employee):
        return {"id": employee.department_id, "name": employee.department.name}

    def get_manager(self, employee):
        if not employee.manager_id:
            return None
        return {"id": employee.manager_id, "full_name": employee.manager.full_name}


class EmployeeWriteSerializer(serializers.Serializer):
    """
    Input for creating and updating an employee. It spans two tables (the login
    account and the work profile), so it is a plain Serializer; the actual saving
    is done by employees/services.py.
    """

    email = serializers.EmailField(max_length=150)
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)
    role = serializers.ChoiceField(choices=User.Role.choices)
    employee_code = serializers.CharField(max_length=20)
    full_name = serializers.CharField(max_length=150)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    department = serializers.PrimaryKeyRelatedField(queryset=Department.objects.all())
    job_title = serializers.CharField(max_length=100)
    hire_date = serializers.DateField()
    manager = serializers.PrimaryKeyRelatedField(
        queryset=Employee.objects.select_related("user"), allow_null=True, required=False
    )
    is_active = serializers.BooleanField(required=False)

    # ---- single-field checks ----
    def validate_email(self, value):
        value = value.strip().lower()
        duplicates = User.objects.filter(email=value)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.user_id)
        if duplicates.exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_employee_code(self, value):
        value = value.strip().upper()
        if not CODE_PATTERN.match(value):
            raise serializers.ValidationError(
                "Use 2-20 letters, numbers or hyphens (for example EMP015)."
            )
        duplicates = Employee.objects.filter(employee_code__iexact=value)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError("An employee with this code already exists.")
        return value

    def validate_full_name(self, value):
        return " ".join(value.split())

    def validate_phone(self, value):
        value = value.strip()
        if value and not PHONE_PATTERN.match(value):
            raise serializers.ValidationError(
                "Enter a valid phone number (digits, spaces, +, - and parentheses)."
            )
        return value

    def validate_department(self, department):
        unchanged = self.instance and department.pk == self.instance.department_id
        if not department.is_active and not unchanged:
            raise serializers.ValidationError("This department is inactive.")
        return department

    def validate_manager(self, manager):
        if manager is None:
            return None
        if self.instance and manager.pk == self.instance.pk:
            raise serializers.ValidationError("An employee cannot be their own manager.")
        if manager.user.role != User.Role.MANAGER:
            raise serializers.ValidationError("Select someone who has the Manager role.")
        unchanged = self.instance and manager.pk == self.instance.manager_id
        if not manager.user.is_active and not unchanged:
            raise serializers.ValidationError("This manager's account is inactive.")
        return manager

    # ---- checks that involve several fields ----
    def validate(self, attrs):
        if self.instance is None:
            password = attrs.get("password")
            if not password:
                raise serializers.ValidationError({"password": "A password is required."})
            try:
                validate_password(password, User(email=attrs["email"]))
            except DjangoValidationError as exc:
                raise serializers.ValidationError({"password": list(exc.messages)})
        elif "password" in attrs:
            raise serializers.ValidationError(
                {"password": "Passwords cannot be changed here. The user can use 'Forgot password'."}
            )

        role = attrs.get("role", self.instance.user.role if self.instance else None)
        if role != User.Role.EMPLOYEE:
            if attrs.get("manager") is not None:
                raise serializers.ValidationError(
                    {"manager": "Only employees have a reporting manager; manager and HR leave is reviewed by HR."}
                )
            attrs["manager"] = None  # clear any old value when someone becomes a manager or HR
        return attrs