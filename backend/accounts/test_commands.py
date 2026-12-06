from io import StringIO

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings

from accounts.models import User
from departments.models import Department
from employees.models import Employee
from leaves.invariants import balance_problems
from leaves.models import ApprovalLog, Holiday, LeaveApplication, LeaveBalance, LeaveType

FAST_HASHER = ["django.contrib.auth.hashers.MD5PasswordHasher"]  # tests only
STRONG = "Str0ng-Admin-Pass-1!"


@override_settings(PASSWORD_HASHERS=FAST_HASHER)
class CreateHrAdminTests(TestCase):
    def run_command(self, **options):
        call_command("create_hr_admin", stdout=StringIO(), **options)

    def test_creates_the_account_and_the_employee_profile_together(self):
        self.run_command(email="Boss@Example.com", name="Boss  Person", password=STRONG)
        user = User.objects.get(email="boss@example.com")
        self.assertEqual(user.role, User.Role.HR_ADMIN)
        self.assertTrue(user.check_password(STRONG))
        self.assertNotEqual(user.password, STRONG)
        profile = user.employee
        self.assertEqual((profile.employee_code, profile.full_name), ("HR001", "Boss Person"))
        self.assertEqual(profile.department.name, "Human Resources")

    def test_rejects_weak_passwords_duplicates_and_leaves_nothing_behind(self):
        with self.assertRaises(CommandError):
            self.run_command(email="boss@example.com", name="Boss", password="12345678")
        self.assertFalse(User.objects.filter(email="boss@example.com").exists())

        self.run_command(email="boss@example.com", name="Boss", password=STRONG)
        with self.assertRaises(CommandError):
            self.run_command(email="boss@example.com", name="Boss Again", password=STRONG)  # duplicate email
        with self.assertRaises(CommandError):
            self.run_command(email="other@example.com", name="Other", password=STRONG)  # duplicate code HR001
        self.assertFalse(User.objects.filter(email="other@example.com").exists())
        self.assertEqual(Employee.objects.count(), 1)


@override_settings(PASSWORD_HASHERS=FAST_HASHER, DEBUG=True)
class SeedDemoDataTests(TestCase):
    def seed(self):
        call_command("seed_demo_data", password="Demo-Password-1!", stdout=StringIO())

    def test_builds_a_complete_and_consistent_demo_organization(self):
        self.seed()
        self.assertEqual(User.objects.filter(role=User.Role.HR_ADMIN).count(), 1)
        self.assertEqual(User.objects.filter(role=User.Role.MANAGER).count(), 2)
        self.assertEqual(User.objects.filter(role=User.Role.EMPLOYEE).count(), 8)
        self.assertGreaterEqual(Department.objects.count(), 4)
        self.assertEqual(LeaveType.objects.count(), 5)
        self.assertEqual(Holiday.objects.count(), 3)
        self.assertEqual(LeaveBalance.objects.count(), 11 * 5 * 2)  # everyone, every type, two years

        statuses = set(LeaveApplication.objects.values_list("status", flat=True))
        self.assertTrue({"PENDING", "APPROVED", "REJECTED"} <= statuses)  # what the project brief asks for
        decided = LeaveApplication.objects.exclude(status__in=["PENDING", "CANCELLED"])
        self.assertTrue(all(a.reviewed_by_id and a.reviewed_at for a in decided))
        self.assertEqual(
            ApprovalLog.objects.filter(action__in=["APPROVED", "REJECTED"]).count(), decided.count()
        )
        self.assertEqual(balance_problems(), [])  # balances match the approved leave exactly

    def test_running_it_twice_does_not_duplicate_anything(self):
        self.seed()
        applications = LeaveApplication.objects.count()
        balances = LeaveBalance.objects.count()
        self.seed()
        self.assertEqual(LeaveApplication.objects.count(), applications)
        self.assertEqual(LeaveBalance.objects.count(), balances)
        self.assertEqual(User.objects.count(), 11)