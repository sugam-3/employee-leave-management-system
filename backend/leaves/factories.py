import shutil
import tempfile
from datetime import date
from decimal import Decimal

from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from departments.models import Department
from employees.models import Employee
from leaves.models import LeaveApplication, LeaveBalance, LeaveType, OrganizationSettings
from leaves.services import calculate_leave_days

PASSWORD = "Str0ng-Test-Pass!"  # used only inside automated tests
TEMP_MEDIA = tempfile.mkdtemp(prefix="elms-test-media-")  # uploads in tests never touch backend/media
APPLICATIONS_URL = "/api/v1/leave-applications/"

HR, MGR, EMP = User.Role.HR_ADMIN, User.Role.MANAGER, User.Role.EMPLOYEE


def make_person(email, role, code, name, department, manager=None, hire_date=date(2024, 1, 1)):
    user = User.objects.create_user(email=email, password=PASSWORD, role=role)
    return Employee.objects.create(
        user=user, employee_code=code, full_name=name, department=department,
        manager=manager, job_title="Staff", hire_date=hire_date,
    )


def make_application(employee, leave_type, start, end, status=LeaveApplication.Status.PENDING, deduct=False):
    """Create an application directly in the database (skipping the API rules)."""
    total, _ = calculate_leave_days(start, end)
    application = LeaveApplication.objects.create(
        employee=employee, leave_type=leave_type, start_date=start, end_date=end,
        total_days=total, reason="Test reason", status=status,
    )
    if deduct:
        balance = LeaveBalance.objects.get(employee=employee, leave_type=leave_type, year=start.year)
        balance.used_days += total
        balance.save()
    return application


@override_settings(
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],  # fast hashing, tests only
    MEDIA_ROOT=TEMP_MEDIA,
)
class LeaveTestCase(TestCase):
    YEAR = 2027  # 1 March 2027 is a Monday

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEMP_MEDIA, ignore_errors=True)

    def setUp(self):
        cache.clear()
        OrganizationSettings.load()  # default working days: Monday to Friday

        self.it = Department.objects.create(name="Information Technology")
        self.finance = Department.objects.create(name="Finance")
        self.hr = make_person("hr@example.com", HR, "EMP001", "Hana HR", self.it)
        self.mgr = make_person("mgr@example.com", MGR, "EMP002", "Mira Manager", self.it)
        self.mgr2 = make_person("mgr2@example.com", MGR, "EMP003", "Omar Manager", self.finance)
        self.emp = make_person("emp@example.com", EMP, "EMP004", "Eli Employee", self.it, self.mgr)
        self.emp2 = make_person("emp2@example.com", EMP, "EMP005", "Sara Khan", self.finance, self.mgr2)

        self.annual = LeaveType.objects.create(name="Annual Leave", annual_allowance=18)
        self.sick = LeaveType.objects.create(name="Sick Leave", annual_allowance=10, requires_attachment=True)
        self.unpaid = LeaveType.objects.create(name="Unpaid Leave", annual_allowance=0, is_paid=False)

        self.bal_emp_annual = LeaveBalance.objects.create(
            employee=self.emp, leave_type=self.annual, year=self.YEAR, allocated_days=18
        )
        self.bal_emp_sick = LeaveBalance.objects.create(
            employee=self.emp, leave_type=self.sick, year=self.YEAR, allocated_days=10
        )
        LeaveBalance.objects.create(employee=self.mgr, leave_type=self.annual, year=self.YEAR, allocated_days=18)
        LeaveBalance.objects.create(employee=self.emp2, leave_type=self.annual, year=self.YEAR, allocated_days=18)

    def as_user(self, person):
        client = APIClient()
        client.force_authenticate(person.user)
        return client

    def apply(self, person=None, fmt="json", **overrides):
        """Submit a request for 1-3 March 2027 (Mon-Wed, 3 working days) unless overridden."""
        data = {
            "leave_type": self.annual.pk,
            "start_date": "2027-03-01",
            "end_date": "2027-03-03",
            "reason": "Family trip",
        }
        data.update(overrides)
        return self.as_user(person or self.emp).post(APPLICATIONS_URL, data, format=fmt)