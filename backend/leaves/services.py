from dataclasses import dataclass
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from rest_framework.exceptions import PermissionDenied, ValidationError

from accounts.models import User
from employees.models import Employee
from notifications.services import notify, notify_users

from .models import (
    ApprovalLog,
    Holiday,
    LeaveApplication,
    LeaveBalance,
    LeaveType,
    OrganizationSettings,
)

ZERO = Decimal("0.00")
TWO_PLACES = Decimal("0.01")


def pretty(value):
    return value.strftime("%d %b %Y")


def format_days(value):
    """2.00 -> '2', 2.50 -> '2.5' (for friendly messages)."""
    return format(Decimal(value).normalize(), "f")


def money(value):
    """Fixed two decimals as text, e.g. '15.00' (Decimals are sent to the browser as strings)."""
    return f"{Decimal(value):.2f}"


# ------------------------------------------------------------ calculation ---
def calculate_leave_days(start_date, end_date):
    """
    Count only the days that really are leave days: working days (from the
    organization settings) that are not public holidays.
    Returns (total_days, breakdown).
    """
    working_days = set(OrganizationSettings.load().working_days)
    holidays = set(
        Holiday.objects.filter(date__range=(start_date, end_date)).values_list("date", flat=True)
    )

    total = weekly_off = holiday_days = 0
    day = start_date
    while day <= end_date:
        if day.weekday() not in working_days:
            weekly_off += 1
        elif day in holidays:
            holiday_days += 1
        else:
            total += 1
        day += timedelta(days=1)

    breakdown = {
        "calendar_days": (end_date - start_date).days + 1,
        "weekly_off_days": weekly_off,
        "holiday_days": holiday_days,
    }
    return Decimal(total).quantize(TWO_PLACES), breakdown


# --------------------------------------------------------------- reviewers ---
def eligible_reviewers(employee):
    """
    Who may review this person's leave:
    - an employee: their reporting manager
    - a manager or HR administrator: the HR administrators (never themselves)
    """
    user = employee.user
    if user.role == User.Role.EMPLOYEE:
        manager = employee.manager
        if manager is not None and manager.user.is_active:
            return [manager.user]
        return []
    return list(User.objects.filter(role=User.Role.HR_ADMIN, is_active=True).exclude(pk=user.pk))


# -------------------------------------------------------------- validation ---
def pending_days_for(employee, leave_type, year):
    total = LeaveApplication.objects.filter(
        employee=employee,
        leave_type=leave_type,
        status=LeaveApplication.Status.PENDING,
        start_date__year=year,
    ).aggregate(total=Sum("total_days"))["total"]
    return total or ZERO


@dataclass
class LeaveCheck:
    leave_type: LeaveType
    year: int
    total_days: Decimal
    breakdown: dict
    balance: "LeaveBalance | None"
    pending_days: Decimal

    def as_dict(self):
        data = {
            "total_days": money(self.total_days),
            "year": self.year,
            "is_paid": self.leave_type.is_paid,
            "requires_attachment": self.leave_type.requires_attachment,
            **self.breakdown,
            "balance": None,
        }
        if self.balance is not None:
            remaining = self.balance.allocated_days - self.balance.used_days
            data["balance"] = {
                "allocated_days": money(self.balance.allocated_days),
                "used_days": money(self.balance.used_days),
                "pending_days": money(self.pending_days),
                "remaining_days": money(remaining),
                "available_after_request": money(remaining - self.pending_days - self.total_days),
            }
        return data


def validate_leave_request(employee, leave_type, start_date, end_date, *, has_attachment=False, check_attachment=True):
    """
    Apply every rule to a leave request and return the calculated numbers.
    Raises a ValidationError with a clear message if any rule is broken.
    """
    role = employee.user.role

    if not leave_type.is_active:
        raise ValidationError({"leave_type": ["This leave type is not available."]})

    if role != User.Role.HR_ADMIN and not eligible_reviewers(employee):
        if role == User.Role.EMPLOYEE:
            message = (
                "You have no reporting manager assigned. "
                "Please ask HR to assign one before applying for leave."
            )
        else:
            message = "No HR administrator is available to review your request."
        raise ValidationError({"detail": [message]})

    if end_date < start_date:
        raise ValidationError({"end_date": ["End date cannot be earlier than the start date."]})
    if start_date.year != end_date.year:
        raise ValidationError(
            {
                "end_date": [
                    "A leave request cannot span two calendar years. "
                    "Please submit one request for each year."
                ]
            }
        )
    if start_date < employee.hire_date:
        raise ValidationError({"start_date": ["Leave cannot start before the hire date."]})

    total_days, breakdown = calculate_leave_days(start_date, end_date)
    if total_days <= 0:
        raise ValidationError(
            {"start_date": ["The selected dates contain no working days (only weekly days off or holidays)."]}
        )

    overlap = (
        LeaveApplication.objects.filter(
            employee=employee,
            status__in=[LeaveApplication.Status.PENDING, LeaveApplication.Status.APPROVED],
            start_date__lte=end_date,
            end_date__gte=start_date,
        )
        .order_by("start_date")
        .first()
    )
    if overlap:
        raise ValidationError(
            {
                "start_date": [
                    f"You already have a {overlap.get_status_display().lower()} leave request "
                    f"from {pretty(overlap.start_date)} to {pretty(overlap.end_date)} that overlaps these dates."
                ]
            }
        )

    year = start_date.year
    balance = LeaveBalance.objects.filter(employee=employee, leave_type=leave_type, year=year).first()
    pending = pending_days_for(employee, leave_type, year)

    if leave_type.is_paid:  # unpaid leave needs no balance
        if balance is None:
            raise ValidationError(
                {"leave_type": [f"No {leave_type.name} balance has been allocated for {year}. Please contact HR."]}
            )
        available = max(balance.allocated_days - balance.used_days - pending, ZERO)
        if total_days > available:
            waiting = f" ({format_days(pending)} more are already waiting for approval)" if pending else ""
            raise ValidationError(
                {
                    "leave_type": [
                        f"Not enough {leave_type.name} balance: you requested {format_days(total_days)} day(s) "
                        f"but {format_days(available)} are available{waiting}."
                    ]
                }
            )

    if check_attachment and leave_type.requires_attachment and not has_attachment:
        raise ValidationError({"attachment": [f"A supporting document is required for {leave_type.name}."]})

    return LeaveCheck(leave_type, year, total_days, breakdown, balance, pending)


# -------------------------------------------------------------- submitting ---
@transaction.atomic
def submit_leave_application(employee, leave_type, start_date, end_date, reason, attachment=None):
    # Lock the employee row: two simultaneous requests from the same person
    # are handled one after the other, so the overlap and balance checks stay correct.
    Employee.objects.select_for_update().get(pk=employee.pk)

    check = validate_leave_request(
        employee, leave_type, start_date, end_date, has_attachment=attachment is not None
    )
    application = LeaveApplication.objects.create(
        employee=employee,
        leave_type=leave_type,
        start_date=start_date,
        end_date=end_date,
        total_days=check.total_days,  # always the backend's own calculation
        reason=reason.strip(),
        attachment=attachment,
        status=LeaveApplication.Status.PENDING,
    )
    ApprovalLog.objects.create(
        leave_application=application,
        action_by=employee.user,
        action=ApprovalLog.Action.SUBMITTED,
    )

    days = format_days(check.total_days)
    period = f"{pretty(start_date)} to {pretty(end_date)}"
    notify(
        employee.user,
        "Leave application submitted",
        f"Your {leave_type.name} request for {period} ({days} day(s)) has been submitted.",
    )
    notify_users(
        eligible_reviewers(employee),
        "New leave request",
        f"{employee.full_name} has requested {days} day(s) of {leave_type.name} from {period}.",
    )
    return application


# -------------------------------------------------------------- cancelling ---
def can_cancel(user, application):
    """Used by the API to tell the screen whether to show a Cancel button."""
    is_owner = application.employee.user_id == user.pk
    is_hr = user.role == User.Role.HR_ADMIN
    if application.status == LeaveApplication.Status.PENDING:
        return is_owner or is_hr
    if application.status == LeaveApplication.Status.APPROVED:
        return is_hr and not is_owner
    return False


@transaction.atomic
def cancel_leave_application(application_id, actor, remarks=""):
    # Lock the row so two simultaneous cancels cannot both restore the balance
    application = (
        LeaveApplication.objects.select_for_update(of=("self",))
        .select_related("employee__user", "leave_type")
        .get(pk=application_id)
    )
    employee = application.employee
    is_owner = employee.user_id == actor.pk
    is_hr = actor.role == User.Role.HR_ADMIN

    if not (is_owner or is_hr):
        raise PermissionDenied("You do not have permission to cancel this application.")

    status = application.status
    if status == LeaveApplication.Status.APPROVED:
        if not is_hr:
            raise ValidationError({"detail": ["Approved leave can only be cancelled by HR. Please contact HR."]})
        if is_owner:
            raise ValidationError({"detail": ["Another HR administrator must cancel your approved leave."]})
    elif status != LeaveApplication.Status.PENDING:
        raise ValidationError(
            {"detail": [f"A {application.get_status_display().lower()} application cannot be cancelled."]}
        )

    if status == LeaveApplication.Status.APPROVED:
        # Give the days back, exactly once (the status check above runs under the row lock)
        balance = (
            LeaveBalance.objects.select_for_update()
            .filter(
                employee_id=application.employee_id,
                leave_type_id=application.leave_type_id,
                year=application.start_date.year,
            )
            .first()
        )
        if balance is not None:
            balance.used_days = max(ZERO, balance.used_days - application.total_days)
            balance.save(update_fields=["used_days", "updated_at"])

    application.status = LeaveApplication.Status.CANCELLED
    application.save(update_fields=["status", "updated_at"])
    ApprovalLog.objects.create(
        leave_application=application,
        action_by=actor,
        action=ApprovalLog.Action.CANCELLED,
        remarks=remarks,
    )

    label = (
        f"{application.leave_type.name} request "
        f"({pretty(application.start_date)} to {pretty(application.end_date)})"
    )
    owner_message = f"You cancelled your {label}." if is_owner else f"Your {label} was cancelled by HR."
    notify(employee.user, "Leave application cancelled", owner_message)
    others = [user for user in eligible_reviewers(employee) if user.pk != actor.pk]
    notify_users(others, "Leave request cancelled", f"{employee.full_name}'s {label} was cancelled.")
    return application


# ------------------------------------------------------------- allocation ---
@transaction.atomic
def allocate_balances(*, year, employees, leave_types, allocated_days=None):
    """Create the missing balance rows. Existing rows are never touched."""
    existing = set(
        LeaveBalance.objects.filter(
            year=year, employee__in=employees, leave_type__in=leave_types
        ).values_list("employee_id", "leave_type_id")
    )
    new_rows = [
        LeaveBalance(
            employee=employee,
            leave_type=leave_type,
            year=year,
            allocated_days=allocated_days if allocated_days is not None else leave_type.annual_allowance,
        )
        for employee in employees
        for leave_type in leave_types
        if (employee.pk, leave_type.pk) not in existing
    ]
    LeaveBalance.objects.bulk_create(new_rows, ignore_conflicts=True)
    total = len(employees) * len(leave_types)
    return {"created": len(new_rows), "skipped": total - len(new_rows)}