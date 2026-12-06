from django.db.models import Sum

from .models import LeaveApplication, LeaveBalance
from .services import ZERO


def balance_problems():
    """
    The golden rule of the leave balances. Returns a list of broken rules (empty = healthy):
    every balance's used days must equal the approved leave behind it, and paid leave
    can never be used beyond what was allocated.
    """
    problems = []
    for balance in LeaveBalance.objects.select_related("employee", "leave_type"):
        approved = (
            LeaveApplication.objects.filter(
                employee=balance.employee,
                leave_type=balance.leave_type,
                status=LeaveApplication.Status.APPROVED,
                start_date__year=balance.year,
            ).aggregate(total=Sum("total_days"))["total"]
            or ZERO
        )
        if balance.used_days != approved:
            problems.append(f"{balance}: used {balance.used_days}, but approved leave adds up to {approved}")
        if balance.leave_type.is_paid and balance.used_days > balance.allocated_days:
            problems.append(f"{balance}: used more than was allocated")
    return problems