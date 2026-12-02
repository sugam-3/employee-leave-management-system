from django_filters import rest_framework as filters

from .models import LeaveApplication, LeaveBalance


class LeaveApplicationFilter(filters.FilterSet):
    department = filters.NumberFilter(field_name="employee__department_id")
    year = filters.NumberFilter(field_name="start_date__year")
    # from_date / to_date select every request that overlaps that window
    from_date = filters.DateFilter(method="filter_from_date")
    to_date = filters.DateFilter(method="filter_to_date")

    class Meta:
        model = LeaveApplication
        fields = ["status", "leave_type", "employee"]

    def filter_from_date(self, queryset, name, value):
        return queryset.filter(end_date__gte=value)

    def filter_to_date(self, queryset, name, value):
        return queryset.filter(start_date__lte=value)


class LeaveBalanceFilter(filters.FilterSet):
    department = filters.NumberFilter(field_name="employee__department_id")

    class Meta:
        model = LeaveBalance
        fields = ["employee", "leave_type", "year"]