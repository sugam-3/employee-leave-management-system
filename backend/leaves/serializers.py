from rest_framework import serializers

from departments.models import Department
from employees.models import Employee

from .models import LeaveApplication, LeaveBalance, LeaveType, OrganizationSettings
from .services import can_cancel, format_days, money
from .validators import validate_attachment as check_attachment


def person_name(user):
    if user is None:
        return None
    employee = getattr(user, "employee", None)
    return employee.full_name if employee else user.email


# ------------------------------------------------------------ leave types ---
class LeaveTypeSerializer(serializers.ModelSerializer):
    annual_allowance = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=0, max_value=366)

    class Meta:
        model = LeaveType
        fields = (
            "id", "name", "description", "annual_allowance",
            "is_paid", "requires_attachment", "is_active", "created_at",
        )
        read_only_fields = ("created_at",)

    def validate_name(self, value):
        value = " ".join(value.split())
        duplicates = LeaveType.objects.filter(name__iexact=value)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError("A leave type with this name already exists.")
        return value


# ------------------------------------------------------ organization settings ---
class OrganizationSettingsSerializer(serializers.ModelSerializer):
    working_days = serializers.ListField(
        child=serializers.IntegerField(min_value=0, max_value=6), allow_empty=False
    )

    class Meta:
        model = OrganizationSettings
        fields = ("working_days", "updated_at")
        read_only_fields = ("updated_at",)

    def validate_working_days(self, value):
        if len(set(value)) != len(value):
            raise serializers.ValidationError("Each weekday can only be listed once.")
        return sorted(value)


# --------------------------------------------------------------- balances ---
class LeaveBalanceSerializer(serializers.ModelSerializer):
    employee = serializers.SerializerMethodField()
    leave_type = serializers.SerializerMethodField()
    remaining_days = serializers.DecimalField(max_digits=8, decimal_places=2, read_only=True)
    pending_days = serializers.DecimalField(max_digits=8, decimal_places=2, read_only=True)
    available_days = serializers.SerializerMethodField()

    class Meta:
        model = LeaveBalance
        fields = (
            "id", "employee", "leave_type", "year", "allocated_days", "used_days",
            "remaining_days", "pending_days", "available_days", "updated_at",
        )

    def get_employee(self, balance):
        employee = balance.employee
        return {
            "id": employee.id,
            "full_name": employee.full_name,
            "employee_code": employee.employee_code,
            "department": employee.department.name,
        }

    def get_leave_type(self, balance):
        return {
            "id": balance.leave_type_id,
            "name": balance.leave_type.name,
            "is_paid": balance.leave_type.is_paid,
        }

    def get_available_days(self, balance):
        """What can still be requested: remaining minus days already waiting for approval."""
        return money(max(balance.remaining_days - balance.pending_days, 0))


class LeaveBalanceUpdateSerializer(serializers.Serializer):
    allocated_days = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=0, max_value=366)

    def validate_allocated_days(self, value):
        balance = self.instance
        if balance.leave_type.is_paid and value < balance.used_days:
            raise serializers.ValidationError(
                f"The allocation cannot be lower than the {format_days(balance.used_days)} day(s) already used."
            )
        return value


class AllocateSerializer(serializers.Serializer):
    year = serializers.IntegerField(min_value=2000, max_value=2100)
    scope = serializers.ChoiceField(choices=["employee", "department", "all"])
    employee = serializers.PrimaryKeyRelatedField(
        queryset=Employee.objects.select_related("user"), required=False
    )
    department = serializers.PrimaryKeyRelatedField(queryset=Department.objects.all(), required=False)
    leave_type = serializers.PrimaryKeyRelatedField(
        queryset=LeaveType.objects.filter(is_active=True), required=False
    )
    allocated_days = serializers.DecimalField(
        max_digits=6, decimal_places=2, min_value=0, max_value=366, required=False
    )

    def validate(self, attrs):
        if attrs["scope"] == "employee" and "employee" not in attrs:
            raise serializers.ValidationError({"employee": "Select an employee."})
        if attrs["scope"] == "department" and "department" not in attrs:
            raise serializers.ValidationError({"department": "Select a department."})
        if "allocated_days" in attrs and "leave_type" not in attrs:
            raise serializers.ValidationError(
                {"leave_type": "Choose a leave type to set a custom number of days."}
            )
        return attrs


# ----------------------------------------------------------- applications ---
class LeaveApplicationSerializer(serializers.ModelSerializer):
    employee = serializers.SerializerMethodField()
    leave_type = serializers.SerializerMethodField()
    has_attachment = serializers.SerializerMethodField()
    reviewed_by = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()
    history = serializers.SerializerMethodField()

    class Meta:
        model = LeaveApplication
        fields = (
            "id", "employee", "leave_type", "start_date", "end_date", "total_days", "reason",
            "has_attachment", "status", "reviewed_by", "reviewed_at", "reviewer_comment",
            "can_cancel", "history", "created_at", "updated_at",
        )

    def get_employee(self, application):
        employee = application.employee
        return {
            "id": employee.id,
            "full_name": employee.full_name,
            "employee_code": employee.employee_code,
            "department": employee.department.name,
        }

    def get_leave_type(self, application):
        return {
            "id": application.leave_type_id,
            "name": application.leave_type.name,
            "is_paid": application.leave_type.is_paid,
        }

    def get_has_attachment(self, application):
        return bool(application.attachment)

    def get_reviewed_by(self, application):
        return person_name(application.reviewed_by)

    def get_can_cancel(self, application):
        request = self.context.get("request")
        return bool(request and can_cancel(request.user, application))

    def get_history(self, application):
        return [
            {
                "id": log.id,
                "action": log.action,
                "by": person_name(log.action_by),
                "remarks": log.remarks,
                "created_at": log.created_at.isoformat(),
            }
            for log in application.logs.all()
        ]


class LeavePreviewSerializer(serializers.Serializer):
    leave_type = serializers.PrimaryKeyRelatedField(queryset=LeaveType.objects.all())
    start_date = serializers.DateField()
    end_date = serializers.DateField()


class LeaveApplicationCreateSerializer(LeavePreviewSerializer):
    reason = serializers.CharField(max_length=2000)
    attachment = serializers.FileField(required=False)

    def validate_attachment(self, value):
        return check_attachment(value)