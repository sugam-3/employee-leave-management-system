from datetime import date

from django.utils import timezone
from rest_framework import serializers

from leaves.models import LeaveApplication

MAX_PERIOD_DAYS = 366 * 5


class ReportFilterSerializer(serializers.Serializer):
    """The query-string filters shared by every report."""

    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False)
    department = serializers.IntegerField(required=False, min_value=1)
    leave_type = serializers.IntegerField(required=False, min_value=1)
    status = serializers.ChoiceField(choices=LeaveApplication.Status.choices, required=False)

    def validate(self, attrs):
        today = timezone.localdate()
        start = attrs.get("start_date") or date(today.year, 1, 1)  # default: this calendar year
        end = attrs.get("end_date") or date(today.year, 12, 31)
        if end < start:
            raise serializers.ValidationError({"end_date": ["The end date cannot be earlier than the start date."]})
        if (end - start).days > MAX_PERIOD_DAYS:
            raise serializers.ValidationError({"end_date": ["Choose a period of at most five years."]})
        attrs["start_date"] = start
        attrs["end_date"] = end
        return attrs