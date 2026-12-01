from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q


def default_working_days():
    """Monday to Friday. HR can change this in settings (0=Monday ... 6=Sunday)."""
    return [0, 1, 2, 3, 4]


class OrganizationSettings(models.Model):
    """Single-row table of organization-wide settings (currently: working days)."""

    working_days = models.JSONField(
        default=default_working_days,
        help_text="Weekday numbers counted as working days: 0=Monday ... 6=Sunday.",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "organization settings"

    def clean(self):
        days = self.working_days
        valid = (
            isinstance(days, list)
            and len(days) > 0
            and all(isinstance(d, int) and not isinstance(d, bool) and 0 <= d <= 6 for d in days)
            and len(set(days)) == len(days)
        )
        if not valid:
            raise ValidationError(
                {"working_days": "Provide a non-empty list of unique weekday numbers between 0 and 6."}
            )

    def save(self, *args, **kwargs):
        self.clean()
        self.pk = 1  # always the same single row
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return "Organization settings"


class Holiday(models.Model):
    name = models.CharField(max_length=150)
    date = models.DateField(unique=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date"]

    def __str__(self):
        return f"{self.name} ({self.date})"


class LeaveType(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    annual_allowance = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    is_paid = models.BooleanField(default=True)
    requires_attachment = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.CheckConstraint(
                condition=Q(annual_allowance__gte=0), name="leave_type_allowance_non_negative"
            ),
        ]

    def __str__(self):
        return self.name


class LeaveBalance(models.Model):
    employee = models.ForeignKey(
        "employees.Employee", on_delete=models.PROTECT, related_name="leave_balances"
    )
    leave_type = models.ForeignKey(
        LeaveType, on_delete=models.PROTECT, related_name="balances"
    )
    year = models.PositiveSmallIntegerField()
    allocated_days = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    used_days = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-year", "leave_type__name"]
        constraints = [
            models.UniqueConstraint(
                fields=["employee", "leave_type", "year"], name="unique_balance_per_employee_type_year"
            ),
            models.CheckConstraint(
                condition=Q(allocated_days__gte=0), name="balance_allocated_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(used_days__gte=0), name="balance_used_non_negative"
            ),
        ]
        indexes = [models.Index(fields=["year"])]

    @property
    def remaining_days(self):
        return self.allocated_days - self.used_days

    def __str__(self):
        return f"{self.employee} / {self.leave_type} / {self.year}"


class LeaveApplication(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        CANCELLED = "CANCELLED", "Cancelled"

    employee = models.ForeignKey(
        "employees.Employee", on_delete=models.PROTECT, related_name="leave_applications"
    )
    leave_type = models.ForeignKey(
        LeaveType, on_delete=models.PROTECT, related_name="applications"
    )
    start_date = models.DateField()
    end_date = models.DateField()
    # Always calculated by the backend; never trusted from the frontend.
    total_days = models.DecimalField(max_digits=6, decimal_places=2)
    reason = models.TextField()
    attachment = models.FileField(upload_to="leave_attachments/%Y/%m/", null=True, blank=True)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="reviewed_leave_applications",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewer_comment = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(end_date__gte=F("start_date")), name="leave_end_not_before_start"
            ),
            models.CheckConstraint(
                condition=Q(total_days__gt=0), name="leave_total_days_positive"
            ),
        ]
        indexes = [
            models.Index(fields=["employee", "status"]),
            models.Index(fields=["start_date", "end_date"]),
        ]

    def __str__(self):
        return f"{self.employee} {self.start_date}..{self.end_date} [{self.status}]"


class ApprovalLog(models.Model):
    """Permanent history of what happened to an application and who did it."""

    class Action(models.TextChoices):
        SUBMITTED = "SUBMITTED", "Submitted"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        CANCELLED = "CANCELLED", "Cancelled"

    leave_application = models.ForeignKey(
        LeaveApplication, on_delete=models.PROTECT, related_name="logs"
    )
    action_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="approval_actions"
    )
    action = models.CharField(max_length=10, choices=Action.choices)
    remarks = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.action} on application {self.leave_application_id}"