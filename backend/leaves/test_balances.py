from datetime import date
from decimal import Decimal

from leaves.factories import LeaveTestCase, make_application
from leaves.models import LeaveBalance

URL = "/api/v1/leave-balances/"


class BalanceTests(LeaveTestCase):
    def test_my_balances_show_allocated_used_remaining_and_pending(self):
        self.bal_emp_annual.used_days = Decimal("2.5")
        self.bal_emp_annual.save()
        make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3))  # 3 days pending

        response = self.as_user(self.emp).get(f"{URL}my/", {"year": 2027})
        self.assertEqual(response.status_code, 200)
        annual = {row["leave_type"]["name"]: row for row in response.data}["Annual Leave"]
        self.assertEqual(annual["allocated_days"], "18.00")
        self.assertEqual(annual["used_days"], "2.50")
        self.assertEqual(annual["remaining_days"], "15.50")
        self.assertEqual(annual["pending_days"], "3.00")
        self.assertEqual(annual["available_days"], "12.50")
        self.assertEqual({row["employee"]["id"] for row in response.data}, {self.emp.pk})  # only their own

    def test_my_balances_default_to_the_current_year(self):
        LeaveBalance.objects.create(
            employee=self.emp, leave_type=self.unpaid, year=date.today().year, allocated_days=0
        )
        response = self.as_user(self.emp).get(f"{URL}my/")
        self.assertIn("Unpaid Leave", {row["leave_type"]["name"] for row in response.data})

    def test_employee_cannot_list_all_balances(self):
        self.assertEqual(self.as_user(self.emp).get(URL).status_code, 403)

    def test_manager_list_is_limited_to_direct_reports(self):
        response = self.as_user(self.mgr).get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual({row["employee"]["id"] for row in response.data["results"]}, {self.emp.pk})
        self.assertEqual(response.data["count"], 2)  # annual and sick

    def test_allocate_for_everyone_creates_missing_rows_only(self):
        hr = self.as_user(self.hr)
        first = hr.post(f"{URL}allocate/", {"year": 2028, "scope": "all"}, format="json")
        self.assertEqual(first.data, {"created": 15, "skipped": 0})  # 5 people x 3 leave types
        second = hr.post(f"{URL}allocate/", {"year": 2028, "scope": "all"}, format="json")
        self.assertEqual(second.data, {"created": 0, "skipped": 15})
        row = LeaveBalance.objects.get(employee=self.emp, leave_type=self.annual, year=2028)
        self.assertEqual(row.allocated_days, Decimal("18.00"))  # the leave type's allowance

    def test_allocate_can_override_the_allowance_for_one_employee(self):
        payload = {
            "year": 2028, "scope": "employee", "employee": self.emp.pk,
            "leave_type": self.annual.pk, "allocated_days": "20",
        }
        response = self.as_user(self.hr).post(f"{URL}allocate/", payload, format="json")
        self.assertEqual(response.data["created"], 1)
        row = LeaveBalance.objects.get(employee=self.emp, leave_type=self.annual, year=2028)
        self.assertEqual(row.allocated_days, Decimal("20.00"))

    def test_allocate_for_a_department(self):
        payload = {"year": 2028, "scope": "department", "department": self.finance.pk, "leave_type": self.annual.pk}
        response = self.as_user(self.hr).post(f"{URL}allocate/", payload, format="json")
        self.assertEqual(response.data["created"], 2)  # mgr2 and emp2

    def test_custom_days_need_a_specific_leave_type(self):
        response = self.as_user(self.hr).post(
            f"{URL}allocate/", {"year": 2028, "scope": "all", "allocated_days": "5"}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("leave_type", response.data)

    def test_only_hr_can_allocate(self):
        response = self.as_user(self.emp).post(f"{URL}allocate/", {"year": 2028, "scope": "all"}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_hr_can_adjust_an_allocation(self):
        response = self.as_user(self.hr).patch(
            f"{URL}{self.bal_emp_annual.pk}/", {"allocated_days": "25"}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["allocated_days"], "25.00")

    def test_allocation_cannot_drop_below_the_days_already_used(self):
        self.bal_emp_annual.used_days = Decimal("5")
        self.bal_emp_annual.save()
        response = self.as_user(self.hr).patch(
            f"{URL}{self.bal_emp_annual.pk}/", {"allocated_days": "3"}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("allocated_days", response.data)