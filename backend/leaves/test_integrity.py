import threading
from datetime import date
from decimal import Decimal

from django.db import connections
from django.test import TransactionTestCase, override_settings
from rest_framework.exceptions import ValidationError

from accounts.models import User
from departments.models import Department
from leaves.approvals import approve_leave_application
from leaves.factories import LeaveTestCase, make_application, make_person
from leaves.invariants import balance_problems
from leaves.models import LeaveApplication, LeaveBalance, LeaveType, OrganizationSettings
from leaves.services import submit_leave_application

APPROVALS = "/api/v1/approvals/"
APPLICATIONS = "/api/v1/leave-applications/"


class BalanceIntegrityTests(LeaveTestCase):
    def test_balances_always_match_the_approved_leave_after_a_busy_workflow(self):
        ids = []
        for start, end in [("2027-03-01", "2027-03-03"), ("2027-03-08", "2027-03-12"), ("2027-03-15", "2027-03-16")]:
            response = self.apply(self.emp, start_date=start, end_date=end)
            self.assertEqual(response.status_code, 201, response.data)
            ids.append(response.data["id"])
        unpaid = self.apply(self.emp, leave_type=self.unpaid.pk, start_date="2027-03-22", end_date="2027-03-23")
        self.assertEqual(unpaid.status_code, 201, unpaid.data)

        manager = self.as_user(self.mgr)
        self.assertEqual(manager.post(f"{APPROVALS}{ids[0]}/approve/", {}, format="json").status_code, 200)  # 3 days
        self.assertEqual(manager.post(f"{APPROVALS}{ids[1]}/approve/", {}, format="json").status_code, 200)  # 5 days
        self.assertEqual(manager.post(f"{APPROVALS}{ids[2]}/reject/", {"remarks": "Busy"}, format="json").status_code, 200)
        self.assertEqual(manager.post(f"{APPROVALS}{unpaid.data['id']}/approve/", {}, format="json").status_code, 200)
        self.assertEqual(self.as_user(self.hr).patch(f"{APPLICATIONS}{ids[1]}/cancel/", {}, format="json").status_code, 200)

        self.assertEqual(balance_problems(), [])  # nothing is double-counted or lost
        self.bal_emp_annual.refresh_from_db()
        self.assertEqual(self.bal_emp_annual.used_days, Decimal("3.00"))  # 3 + 5 approved, then 5 cancelled
        unpaid_row = LeaveBalance.objects.get(employee=self.emp, leave_type=self.unpaid, year=2027)
        self.assertEqual(unpaid_row.used_days, Decimal("2.00"))


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class ConcurrencyTests(TransactionTestCase):
    """
    These tests run two requests at the same moment in separate threads. PostgreSQL row locks
    must make exactly one of them win. (TransactionTestCase really commits, so threads see the data.)
    """

    def setUp(self):
        OrganizationSettings.load()
        department = Department.objects.create(name="Information Technology")
        self.mgr = make_person("mgr@example.com", User.Role.MANAGER, "EMP002", "Mira Manager", department)
        self.emp = make_person("emp@example.com", User.Role.EMPLOYEE, "EMP004", "Eli Employee", department, self.mgr)
        self.annual = LeaveType.objects.create(name="Annual Leave", annual_allowance=18)
        LeaveBalance.objects.create(employee=self.emp, leave_type=self.annual, year=2027, allocated_days=18)

    def run_at_once(self, work, count=2):
        outcomes = []

        def worker():
            try:
                work()
                outcomes.append("success")
            except ValidationError:
                outcomes.append("refused")
            finally:
                connections.close_all()  # each thread has its own database connection

        threads = [threading.Thread(target=worker) for _ in range(count)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        return sorted(outcomes)

    def test_two_simultaneous_approvals_deduct_the_balance_only_once(self):
        application = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3))
        outcomes = self.run_at_once(lambda: approve_leave_application(application.pk, self.mgr.user, ""))
        self.assertEqual(outcomes, ["refused", "success"])
        balance = LeaveBalance.objects.get(employee=self.emp, leave_type=self.annual, year=2027)
        self.assertEqual(balance.used_days, Decimal("3.00"))
        self.assertEqual(balance_problems(), [])

    def test_two_simultaneous_identical_submissions_create_only_one_request(self):
        def submit():
            submit_leave_application(
                employee=self.emp, leave_type=self.annual,
                start_date=date(2027, 3, 1), end_date=date(2027, 3, 3), reason="Trip",
            )

        outcomes = self.run_at_once(submit)
        self.assertEqual(outcomes, ["refused", "success"])
        self.assertEqual(LeaveApplication.objects.count(), 1)