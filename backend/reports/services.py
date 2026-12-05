from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from django.db.models import Count, Sum
from django.db.models.functions import ExtractYear, TruncMonth

from departments.models import Department
from employees.models import Employee
from leaves.models import LeaveApplication, LeaveType
from leaves.services import ZERO, money

Status = LeaveApplication.Status
FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


@dataclass(frozen=True)
class ReportFilters:
    start_date: date
    end_date: date
    department: "int | None" = None
    leave_type: "int | None" = None
    status: "str | None" = None


def csv_safe(value):
    """Stop spreadsheets from treating text as a formula (a known attack on exported files)."""
    text = "" if value is None else str(value)
    return f"'{text}" if text.startswith(FORMULA_PREFIXES) else text


def applications(filters, *, use_status=True):
    """Requests whose FIRST day falls inside the period, narrowed by the other filters."""
    queryset = LeaveApplication.objects.filter(
        start_date__gte=filters.start_date, start_date__lte=filters.end_date
    )
    if filters.department:
        queryset = queryset.filter(employee__department_id=filters.department)
    if filters.leave_type:
        queryset = queryset.filter(leave_type_id=filters.leave_type)
    if use_status and filters.status:
        queryset = queryset.filter(status=filters.status)
    return queryset


def usage_applications(filters):
    """Usage statistics describe approved leave, unless another status is asked for."""
    return applications(filters, use_status=False).filter(status=filters.status or Status.APPROVED)


def header(filters):
    return {
        "period": {"start_date": filters.start_date.isoformat(), "end_date": filters.end_date.isoformat()},
        "status": filters.status or Status.APPROVED.value,
    }


def on_leave_today(queryset, today, limit=20):
    """(number of people, details of up to `limit` of them) on approved leave today."""
    rows = list(
        queryset.filter(
            status=Status.APPROVED,
            start_date__lte=today,
            end_date__gte=today,
            employee__user__is_active=True,
        )
        .select_related("employee__department", "leave_type")
        .order_by("employee__full_name")
    )
    people = {row.employee_id for row in rows}
    items = [
        {
            "employee": row.employee.full_name,
            "department": row.employee.department.name,
            "leave_type": row.leave_type.name,
            "start_date": row.start_date.isoformat(),
            "end_date": row.end_date.isoformat(),
        }
        for row in rows[:limit]
    ]
    return len(people), items


def yearly_usage(filters, today, years=5):
    """Approved days per calendar year for the last `years` years (honours department and type)."""
    first_year = today.year - years + 1
    queryset = LeaveApplication.objects.filter(
        status=Status.APPROVED, start_date__year__gte=first_year, start_date__year__lte=today.year
    )
    if filters.department:
        queryset = queryset.filter(employee__department_id=filters.department)
    if filters.leave_type:
        queryset = queryset.filter(leave_type_id=filters.leave_type)

    rows = {
        row["year"]: row
        for row in queryset.annotate(year=ExtractYear("start_date"))
        .values("year")
        .order_by()
        .annotate(applications=Count("id"), days=Sum("total_days"))
    }
    return [
        {
            "year": year,
            "applications": rows.get(year, {}).get("applications", 0),
            "days": money(rows.get(year, {}).get("days") or ZERO),
        }
        for year in range(first_year, today.year + 1)
    ]


def overview(filters, today):
    base = applications(filters, use_status=False)  # the overview always shows every status
    counts = {
        row["status"]: row["n"] for row in base.values("status").order_by().annotate(n=Count("id"))
    }
    approved_days = base.filter(status=Status.APPROVED).aggregate(total=Sum("total_days"))["total"] or ZERO

    employees = Employee.objects.filter(user__is_active=True)
    leave_today = LeaveApplication.objects.all()
    if filters.department:
        employees = employees.filter(department_id=filters.department)
        leave_today = leave_today.filter(employee__department_id=filters.department)
    on_leave_count, on_leave_items = on_leave_today(leave_today, today)

    return {
        "period": header(filters)["period"],
        "totals": {
            "employees": employees.count(),
            "departments": Department.objects.filter(is_active=True).count(),
            "applications": sum(counts.values()),
            "pending": counts.get(Status.PENDING, 0),
            "approved": counts.get(Status.APPROVED, 0),
            "rejected": counts.get(Status.REJECTED, 0),
            "cancelled": counts.get(Status.CANCELLED, 0),
            "approved_days": money(approved_days),
            "on_leave_today": on_leave_count,
        },
        "on_leave_today": on_leave_items,
        "yearly_usage": yearly_usage(filters, today),
    }


def monthly(filters):
    rows = {
        row["month"].strftime("%Y-%m"): row
        for row in usage_applications(filters)
        .annotate(month=TruncMonth("start_date"))
        .values("month")
        .order_by()
        .annotate(applications=Count("id"), days=Sum("total_days"))
    }

    months = []
    year, month = filters.start_date.year, filters.start_date.month
    while (year, month) <= (filters.end_date.year, filters.end_date.month):  # one row per month, zeros included
        key = f"{year}-{month:02d}"
        row = rows.get(key, {})
        months.append(
            {
                "month": key,
                "year": year,
                "month_number": month,
                "applications": row.get("applications", 0),
                "days": money(row.get("days") or ZERO),
            }
        )
        month += 1
        if month == 13:
            year, month = year + 1, 1
    return {**header(filters), "months": months}


def department_report(filters):
    stats = {
        row["employee__department_id"]: row
        for row in usage_applications(filters)
        .values("employee__department_id")
        .order_by()
        .annotate(applications=Count("id"), days=Sum("total_days"))
    }
    headcount = {
        row["department_id"]: row["n"]
        for row in Employee.objects.filter(user__is_active=True)
        .values("department_id")
        .order_by()
        .annotate(n=Count("id"))
    }

    departments = Department.objects.all()
    if filters.department:
        departments = departments.filter(pk=filters.department)

    rows = []
    for department in departments:
        row = stats.get(department.pk, {})
        days = row.get("days") or ZERO
        people = headcount.get(department.pk, 0)
        rows.append(
            {
                "department_id": department.pk,
                "department": department.name,
                "employees": people,
                "applications": row.get("applications", 0),
                "days": money(days),
                "average_days_per_employee": money(Decimal(days) / people) if people else money(ZERO),
            }
        )
    rows.sort(key=lambda item: (-Decimal(item["days"]), item["department"]))
    return {**header(filters), "departments": rows}


def leave_type_report(filters):
    stats = {
        row["leave_type_id"]: row
        for row in usage_applications(filters)
        .values("leave_type_id")
        .order_by()
        .annotate(applications=Count("id"), days=Sum("total_days"))
    }
    total_days = sum((row["days"] or ZERO for row in stats.values()), ZERO)

    leave_types = LeaveType.objects.all()
    if filters.leave_type:
        leave_types = leave_types.filter(pk=filters.leave_type)

    rows = []
    for leave_type in leave_types:
        row = stats.get(leave_type.pk, {})
        days = row.get("days") or ZERO
        rows.append(
            {
                "leave_type_id": leave_type.pk,
                "leave_type": leave_type.name,
                "is_paid": leave_type.is_paid,
                "applications": row.get("applications", 0),
                "days": money(days),
                "share_percent": round(float(days) / float(total_days) * 100, 1) if total_days else 0.0,
            }
        )
    rows.sort(key=lambda item: (-Decimal(item["days"]), item["leave_type"]))
    return {**header(filters), "total_days": money(total_days), "leave_types": rows}