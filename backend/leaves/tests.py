from datetime import date, timedelta
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from django.test import TestCase
from django.utils import timezone

from accounts.models import PasswordResetToken, User
from departments.models import Department
from employees.models import Employee
from leaves.models import (
    ApprovalLog,
    Holiday,
    LeaveApplication,
    LeaveBalance,
    LeaveType,
    OrganizationSettings,
)
from notifications.models import Notification

TEST_PASSWORD = "Str0ng-Test-Pass!"  # used only inside automated tests


def make_user(email, role=User.Role.EMPLOYEE):
    return User.objects.create_user(email=email, password=TEST_PASSWORD, role=role)


def make_employee(user, code, department, manager=None, name="Test Person"):
    return Employee.objects.create(
        user=user,
        employee_code=code,
        full_name=name,
        department=department,
        manager=manager,
        job_title="Tester",
        hire_date=date(2024, 1, 15),
    )


class DatabaseIntegrityTests(TestCase):
    def setUp(self):
        self.dept = Department.objects.create(name="Information Technology")
        self.manager_user = make_user("manager@example.com", User.Role.MANAGER)
        self.manager = make_employee(self.manager_user, "EMP001", self.dept, name="Mia Manager")
        self.emp_user = make_user("emp@example.com")
        self.emp = make_employee(self.emp_user, "EMP002", self.dept, manager=self.manager, name="Eli Employee")
        self.annual = LeaveType.objects.create(name="Annual Leave", annual_allowance=Decimal("18"))

    def make_application(self, **overrides):
        data = dict(
            employee=self.emp,
            leave_type=self.annual,
            start_date=date(2026, 12, 7),
            end_date=date(2026, 12, 8),
            total_days=Decimal("2"),
            reason="Family event",
        )
        data.update(overrides)
        return LeaveApplication.objects.create(**data)

    # ---- users ----
    def test_email_is_normalized_and_unique_ignoring_case(self):
        user = make_user("Mixed.Case@Example.com")
        self.assertEqual(user.email, "mixed.case@example.com")
        self.assertEqual(user.username, user.email)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                make_user("MIXED.case@example.com")

    def test_password_is_hashed(self):
        self.assertNotEqual(self.emp_user.password, TEST_PASSWORD)
        self.assertTrue(self.emp_user.check_password(TEST_PASSWORD))

    def test_default_role_is_employee_and_superuser_is_hr_admin(self):
        self.assertEqual(self.emp_user.role, User.Role.EMPLOYEE)
        admin_user = User.objects.create_superuser(email="root@example.com", password=TEST_PASSWORD)
        self.assertEqual(admin_user.role, User.Role.HR_ADMIN)

    def test_reset_token_usability(self):
        token = PasswordResetToken.objects.create(
            user=self.emp_user, token_hash="a" * 64, expires_at=timezone.now() + timedelta(minutes=20)
        )
        self.assertTrue(token.is_usable)
        token.used_at = timezone.now()
        self.assertFalse(token.is_usable)

    # ---- employees and departments ----
    def test_employee_code_must_be_unique(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                make_employee(make_user("other@example.com"), "EMP002", self.dept)

    def test_employee_cannot_be_own_manager_at_database_level(self):
        self.emp.manager = self.emp
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.emp.save()

    def test_reporting_manager_must_have_manager_role(self):
        other = make_employee(make_user("peer@example.com"), "EMP003", self.dept)
        self.emp.manager = other
        with self.assertRaises(ValidationError):
            self.emp.full_clean()

    def test_only_employees_have_a_reporting_manager(self):
        self.manager.manager = self.manager  # any non-null value; role check should fire
        other_manager = make_employee(
            make_user("m2@example.com", User.Role.MANAGER), "EMP004", self.dept
        )
        other_manager.manager = self.manager
        with self.assertRaises(ValidationError):
            other_manager.clean()

    def test_department_with_employees_cannot_be_deleted(self):
        with self.assertRaises(ProtectedError):
            self.dept.delete()

    def test_direct_reports_relationship(self):
        self.assertEqual(list(self.manager.direct_reports.all()), [self.emp])
        self.assertEqual(self.emp_user.employee, self.emp)

    # ---- balances ----
    def test_balance_unique_per_employee_type_year(self):
        LeaveBalance.objects.create(employee=self.emp, leave_type=self.annual, year=2026, allocated_days=18)
        LeaveBalance.objects.create(employee=self.emp, leave_type=self.annual, year=2027, allocated_days=18)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                LeaveBalance.objects.create(employee=self.emp, leave_type=self.annual, year=2026)

    def test_remaining_days_formula(self):
        balance = LeaveBalance.objects.create(
            employee=self.emp, leave_type=self.annual, year=2026,
            allocated_days=Decimal("18"), used_days=Decimal("5.5"),
        )
        self.assertEqual(balance.remaining_days, Decimal("12.5"))

    def test_negative_balances_are_rejected(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                LeaveBalance.objects.create(
                    employee=self.emp, leave_type=self.annual, year=2026, allocated_days=-1
                )

    # ---- applications, logs, notifications ----
    def test_application_defaults_to_pending(self):
        application = self.make_application()
        self.assertEqual(application.status, LeaveApplication.Status.PENDING)
        self.assertIsNone(application.reviewed_by)

    def test_end_date_before_start_date_is_rejected(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.make_application(start_date=date(2026, 12, 9), end_date=date(2026, 12, 8))

    def test_zero_day_application_is_rejected(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.make_application(total_days=Decimal("0"))

    def test_approval_history_is_kept_and_protected(self):
        application = self.make_application()
        ApprovalLog.objects.create(
            leave_application=application, action_by=self.manager_user,
            action=ApprovalLog.Action.APPROVED, remarks="Enjoy",
        )
        self.assertEqual(application.logs.count(), 1)
        with self.assertRaises(ProtectedError):
            application.delete()

    def test_notification_defaults_to_unread(self):
        note = Notification.objects.create(user=self.emp_user, title="Hi", message="Test")
        self.assertFalse(note.is_read)
        self.assertEqual(self.emp_user.notifications.count(), 1)

    # ---- settings and holidays ----
    def test_organization_settings_is_a_single_row_with_default_working_days(self):
        first = OrganizationSettings.load()
        OrganizationSettings(working_days=[0, 1, 2, 3]).save()
        self.assertEqual(OrganizationSettings.objects.count(), 1)
        self.assertEqual(first.pk, 1)
        self.assertEqual(OrganizationSettings.load().working_days, [0, 1, 2, 3])

    def test_invalid_working_days_are_rejected(self):
        for bad in ([], [7], [1, 1], "mon"):
            with self.assertRaises(ValidationError):
                OrganizationSettings(working_days=bad).save()

    def test_holiday_dates_are_unique(self):
        Holiday.objects.create(name="New Year", date=date(2027, 1, 1))
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Holiday.objects.create(name="Duplicate", date=date(2027, 1, 1))