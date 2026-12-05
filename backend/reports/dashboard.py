from django.db.models import Sum

from accounts.models import User
from departments.models import Department
from employees.models import Employee
from leaves.models import LeaveApplication, LeaveBalance
from leaves.services import ZERO, money

from .services import on_leave_today

Status = LeaveApplication.Status


def my_leave_summary(user, today):
    """The person's own leave numbers for this year (paid leave types only)."""
    employee = getattr(user, "employee", None)
    if employee is None:
        return {
            "allocated_days": money(ZERO),
            "used_days": money(ZERO),
            "remaining_days": money(ZERO),
            "pending_applications": 0,
            "upcoming_leave": None,
        }

    totals = LeaveBalance.objects.filter(
        employee=employee, year=today.year, leave_type__is_paid=True
    ).aggregate(allocated=Sum("allocated_days"), used=Sum("used_days"))
    allocated = totals["allocated"] or ZERO
    used = totals["used"] or ZERO

    upcoming = (
        LeaveApplication.objects.filter(employee=employee, status=Status.APPROVED, end_date__gte=today)
        .select_related("leave_type")
        .order_by("start_date")
        .first()
    )
    return {
        "allocated_days": money(allocated),
        "used_days": money(used),
        "remaining_days": money(allocated - used),
        "pending_applications": LeaveApplication.objects.filter(employee=employee, status=Status.PENDING).count(),
        "upcoming_leave": None
        if upcoming is None
        else {
            "leave_type": upcoming.leave_type.name,
            "start_date": upcoming.start_date.isoformat(),
            "end_date": upcoming.end_date.isoformat(),
            "total_days": money(upcoming.total_days),
        },
    }


def team_block(user, today):
    team = LeaveApplication.objects.filter(employee__manager__user=user)
    on_leave_count, on_leave_items = on_leave_today(team, today)
    block = {
        "team_members": Employee.objects.filter(manager__user=user, user__is_active=True).count(),
        "pending_requests": team.filter(status=Status.PENDING, employee__user__role=User.Role.EMPLOYEE).count(),
        "approved_requests": team.filter(status=Status.APPROVED, start_date__year=today.year).count(),
        "on_leave_today_count": on_leave_count,
    }
    return block, on_leave_items


def organization_block(user, today):
    everything = LeaveApplication.objects.all()
    on_leave_count, on_leave_items = on_leave_today(everything, today)
    awaiting_hr = (
        everything.filter(
            status=Status.PENDING, employee__user__role__in=[User.Role.MANAGER, User.Role.HR_ADMIN]
        ).exclude(employee__user=user)  # never counts your own request
    )
    block = {
        "total_employees": Employee.objects.filter(user__is_active=True).count(),
        "total_departments": Department.objects.filter(is_active=True).count(),
        "pending_applications": everything.filter(status=Status.PENDING).count(),
        "approved_applications": everything.filter(status=Status.APPROVED, start_date__year=today.year).count(),
        "rejected_applications": everything.filter(status=Status.REJECTED, start_date__year=today.year).count(),
        "awaiting_hr_decision": awaiting_hr.count(),
        "on_leave_today_count": on_leave_count,
    }
    return block, on_leave_items


def build_dashboard(user, today):
    data = {"role": user.role, "year": today.year, "my_leave": my_leave_summary(user, today)}
    if user.role == User.Role.MANAGER:
        data["team"], data["on_leave_today"] = team_block(user, today)
    elif user.role == User.Role.HR_ADMIN:
        data["organization"], data["on_leave_today"] = organization_block(user, today)
    return data