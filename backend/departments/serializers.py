from rest_framework import serializers

from .models import Department
from .services import deactivation_blocker


class DepartmentSerializer(serializers.ModelSerializer):
    employee_count = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = ("id", "name", "description", "is_active", "employee_count", "created_at", "updated_at")
        read_only_fields = ("created_at", "updated_at")

    def get_employee_count(self, department):
        # The list view pre-computes this in one query; other views fall back to counting
        count = getattr(department, "active_employee_count", None)
        if count is None:
            count = department.employees.filter(user__is_active=True).count()
        return count

    def validate_name(self, value):
        value = " ".join(value.split())  # trim and collapse repeated spaces
        duplicates = Department.objects.filter(name__iexact=value)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError("A department with this name already exists.")
        return value

    def validate_is_active(self, value):
        if self.instance and self.instance.is_active and value is False:
            blocker = deactivation_blocker(self.instance)
            if blocker:
                raise serializers.ValidationError(blocker)
        return value