from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q


class Employee(models.Model):
    """
    Work profile of a user. Every user (including HR admins) has exactly one.
    Account status (active/inactive) lives on the linked User.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="employee"
    )
    employee_code = models.CharField(max_length=20, unique=True)
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=20, blank=True)
    department = models.ForeignKey(
        "departments.Department", on_delete=models.PROTECT, related_name="employees"
    )
    # Reporting manager. Only used for EMPLOYEE-role people; manager and HR
    # leave is reviewed by HR administrators.
    manager = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="direct_reports",
    )
    job_title = models.CharField(max_length=100)
    hire_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["full_name"]
        indexes = [models.Index(fields=["full_name"])]
        constraints = [
            models.CheckConstraint(
                condition=~Q(manager=F("id")), name="employee_not_own_manager"
            ),
        ]

    @property
    def is_active(self):
        return self.user.is_active

    @property
    def email(self):
        return self.user.email

    def clean(self):
        # Imported here to keep this module independent of accounts at import time
        from accounts.models import User

        if self.manager_id is None:
            return
        if self.pk and self.manager_id == self.pk:
            raise ValidationError({"manager": "An employee cannot be their own manager."})
        if self.manager.user.role != User.Role.MANAGER:
            raise ValidationError({"manager": "The reporting manager must have the Manager role."})
        if self.user.role != User.Role.EMPLOYEE:
            raise ValidationError(
                {"manager": "Only employees have a reporting manager; manager and HR leave is reviewed by HR."}
            )

    def __str__(self):
        return f"{self.employee_code} - {self.full_name}"