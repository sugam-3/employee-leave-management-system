from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework.exceptions import ValidationError

from accounts.models import User
from accounts.services import revoke_all_refresh_tokens
from notifications.services import notify_hr_admins

from .models import Employee

PROFILE_FIELDS = (
    "employee_code", "full_name", "phone", "department", "job_title", "hire_date", "manager",
)


def _display_name(user):
    employee = getattr(user, "employee", None)
    return employee.full_name if employee else user.email


def _save_employee(employee):
    """Run the model's own validation (manager role, uniqueness, ...) and save."""
    try:
        employee.full_clean()
    except DjangoValidationError as exc:
        raise ValidationError(exc.message_dict if hasattr(exc, "error_dict") else exc.messages)
    employee.save()


def _check_can_deactivate(employee, actor):
    if employee.user_id == actor.pk:
        raise ValidationError({"is_active": ["You cannot deactivate your own account."]})
    active_reports = employee.direct_reports.filter(user__is_active=True).count()
    if active_reports:
        raise ValidationError(
            {
                "is_active": [
                    f"This manager still has {active_reports} active direct report(s). "
                    "Reassign them to another manager first."
                ]
            }
        )


@transaction.atomic
def create_employee(data, actor):
    """Create the login account and the work profile together (all or nothing)."""
    user = User.objects.create_user(
        email=data["email"],
        password=data["password"],  # hashed by Django; never stored as plain text
        role=data["role"],
        is_active=data.get("is_active", True),
    )
    employee = Employee(
        user=user,
        employee_code=data["employee_code"],
        full_name=data["full_name"],
        phone=data.get("phone", ""),
        department=data["department"],
        job_title=data["job_title"],
        hire_date=data["hire_date"],
        manager=data.get("manager"),
    )
    _save_employee(employee)

    notify_hr_admins(
        "Employee account created",
        f"{_display_name(actor)} created an account for {employee.full_name} ({employee.employee_code}).",
    )
    return employee


@transaction.atomic
def update_employee(employee, data, actor):
    user = employee.user
    new_role = data.get("role", user.role)
    new_active = data.get("is_active", user.is_active)
    role_changed = new_role != user.role
    deactivating = user.is_active and not new_active

    if role_changed:
        if user.pk == actor.pk:
            raise ValidationError({"role": ["You cannot change your own role."]})
        if user.role == User.Role.MANAGER and employee.direct_reports.exists():
            raise ValidationError(
                {"role": ["This manager still has direct reports. Reassign them first."]}
            )
    if deactivating:
        _check_can_deactivate(employee, actor)

    if "email" in data:
        user.email = data["email"]
    user.role = new_role
    user.is_active = new_active
    user.save()

    for field in PROFILE_FIELDS:
        if field in data:
            setattr(employee, field, data[field])
    _save_employee(employee)

    if deactivating:
        revoke_all_refresh_tokens(user)  # sign them out everywhere
    return employee


@transaction.atomic
def deactivate_employee(employee, actor):
    user = employee.user
    if not user.is_active:
        return employee
    _check_can_deactivate(employee, actor)
    user.is_active = False
    user.save(update_fields=["is_active"])
    revoke_all_refresh_tokens(user)
    return employee