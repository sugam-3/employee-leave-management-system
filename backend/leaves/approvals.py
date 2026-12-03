from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from employees.models import Employee
from notifications.services import notify

from .models import ApprovalLog, LeaveApplication, LeaveBalance
from .services import ZERO, eligible_reviewers, format_days, money, pending_days_for, pretty


def can_review(user, application):
    """True when this person may approve or reject this application right now."""
    if application.status != LeaveApplication.Status.PENDING:
        return False
    return any(reviewer.pk == user.pk for reviewer in eligible_reviewers(application.employee))


def balance_summary(application):
    """The employee's balance for this application's leave type and year (or None)."""
    year = application.start_date.year
    balance = LeaveBalance.objects.filter(
        employee=application.employee, leave_type=application.leave_type, year=year
    ).first()
    if balance is None:
        return None

    remaining = balance.allocated_days - balance.used_days
    pending = pending_days_for(application.employee, application.leave_type, year)
    after_approval = None
    if application.status == LeaveApplication.Status.PENDING:
        after_approval = money(remaining - application.total_days)
    return {
        "allocated_days": money(balance.allocated_days),
        "used_days": money(balance.used_days),
        "remaining_days": money(remaining),
        "pending_days": money(pending),  # includes this request while it is pending
        "remaining_after_approval": after_approval,
    }


def _lock_pending(application_id, reviewer):
    """Lock the application and make sure this reviewer may still decide it."""
    application = (
        LeaveApplication.objects.select_for_update(of=("self",))
        .select_related("employee__user", "employee__manager__user", "leave_type")
        .get(pk=application_id)
    )
    # Checked AFTER the lock, so two simultaneous decisions cannot both succeed
    if application.status != LeaveApplication.Status.PENDING:
        raise ValidationError(
            {"detail": [f"This application has already been {application.get_status_display().lower()}."]}
        )
    if not can_review(reviewer, application):
        raise PermissionDenied("You are not allowed to review this application.")
    if not application.employee.user.is_active:
        raise ValidationError({"detail": ["This employee's account is inactive."]})
    return application


def _record_decision(application, reviewer, status, action, remarks):
    application.status = status
    application.reviewed_by = reviewer
    application.reviewed_at = timezone.now()
    application.reviewer_comment = remarks
    application.save(update_fields=["status", "reviewed_by", "reviewed_at", "reviewer_comment", "updated_at"])
    ApprovalLog.objects.create(
        leave_application=application, action_by=reviewer, action=action, remarks=remarks
    )


@transaction.atomic
def approve_leave_application(application_id, reviewer, remarks=""):
    application = _lock_pending(application_id, reviewer)
    leave_type = application.leave_type
    year = application.start_date.year

    # Lock the employee row, then their balance row, so balance changes are done one at a time
    Employee.objects.select_for_update().get(pk=application.employee_id)
    balance = (
        LeaveBalance.objects.select_for_update()
        .filter(employee_id=application.employee_id, leave_type_id=leave_type.pk, year=year)
        .first()
    )

    if leave_type.is_paid:
        if balance is None:
            raise ValidationError(
                {"detail": [f"No {leave_type.name} balance exists for {year}. Ask HR to allocate one first."]}
            )
        remaining = balance.allocated_days - balance.used_days
        if application.total_days > remaining:
            raise ValidationError(
                {
                    "detail": [
                        f"The employee only has {format_days(remaining)} day(s) of {leave_type.name} left, "
                        f"but this request needs {format_days(application.total_days)}. "
                        "Ask HR to adjust the balance, or reject the request."
                    ]
                }
            )
    elif balance is None:
        # Unpaid leave needs no balance, but we still track the days taken
        balance = LeaveBalance(
            employee_id=application.employee_id,
            leave_type=leave_type,
            year=year,
            allocated_days=ZERO,
            used_days=ZERO,
        )

    balance.used_days += application.total_days  # the one and only deduction
    balance.save()

    _record_decision(application, reviewer, LeaveApplication.Status.APPROVED, ApprovalLog.Action.APPROVED, remarks)

    message = (
        f"Your {leave_type.name} request ({pretty(application.start_date)} to {pretty(application.end_date)}, "
        f"{format_days(application.total_days)} day(s)) has been approved."
    )
    if remarks:
        message += f" Note from your reviewer: {remarks}"
    notify(application.employee.user, "Leave application approved", message)
    return application


@transaction.atomic
def reject_leave_application(application_id, reviewer, remarks):
    application = _lock_pending(application_id, reviewer)
    _record_decision(application, reviewer, LeaveApplication.Status.REJECTED, ApprovalLog.Action.REJECTED, remarks)

    notify(
        application.employee.user,
        "Leave application rejected",
        f"Your {application.leave_type.name} request ({pretty(application.start_date)} to "
        f"{pretty(application.end_date)}) was rejected. Reason: {remarks}",
    )
    return application  # the balance is never touched when a request is rejected