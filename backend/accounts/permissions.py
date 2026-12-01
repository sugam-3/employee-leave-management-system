from rest_framework.permissions import BasePermission

from .models import User


class HasRole(BasePermission):
    """Base class: allow only active, logged-in users whose role is in allowed_roles."""

    allowed_roles = ()
    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.role in self.allowed_roles
        )


class IsEmployee(HasRole):
    allowed_roles = (User.Role.EMPLOYEE,)


class IsManager(HasRole):
    allowed_roles = (User.Role.MANAGER,)


class IsHRAdmin(HasRole):
    allowed_roles = (User.Role.HR_ADMIN,)


class IsManagerOrHRAdmin(HasRole):
    allowed_roles = (User.Role.MANAGER, User.Role.HR_ADMIN)