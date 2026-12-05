import csv
import io
from datetime import date
from unittest.mock import patch

from rest_framework.test import APIClient

from accounts.models import User
from leaves.factories import PASSWORD, LeaveTestCase, make_application
from leaves.models import LeaveApplication

REPORTS = "/api/v1/reports/"
DASHBOARD = "/api/v1/dashboard/"
TODAY = date(2027, 3, 2)  # a Tuesday
Status = LeaveApplication.Status


class ReportTestCase(LeaveTestCase):
    def setUp(self):
        super().setUp()
        patcher = patch("django.utils.timezone.localdate", return_value=TODAY)
        patcher.start()
        self.addCleanup(patcher.stop)

        approved = Status.APPROVED
        self.emp_annual = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=approved)
        self.emp_sick = make_application(self.emp, self.sick, date(2027, 3, 8), date(2027, 3, 9), status=approved)
        self.emp_pending = make_application(self.emp, self.annual, date(2027, 4, 5), date(2027, 4, 7))
        make_application(self.emp, self.annual, date(2027, 5, 3), date(2027, 5, 4), status=Status.REJECTED)
        make_application(self.emp, self.annual, date(2027, 6, 7), date(2027, 6, 8), status=Status.CANCELLED)
        self.emp2_annual = make_application(self.emp2, self.annual, date(2027, 3, 15), date(2027, 3, 17), status=approved)
        self.emp2_unpaid = make_application(self.emp2, self.unpaid, date(2027, 4, 12), date(2027, 4, 13), status=approved)
        self.mgr_annual = make_application(self.mgr, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=approved)
        self.hr_client = self.as_user(self.hr)

    def get(self, name, **params):
        return self.hr_client.get(f"{REPORTS}{name}/", params)


class ReportTests(ReportTestCase):
    def test_overview_counts_every_status_and_who_is_on_leave_today(self):
        response = self.get("overview")
        self.assertEqual(response.status_code, 200, response.data)
        data = response.data
        self.assertEqual(data["period"], {"start_date": "2027-01-01", "end_date": "2027-12-31"})
        totals = data["totals"]
        self.assertEqual((totals["employees"], totals["departments"]), (5, 2))
        self.assertEqual(totals["applications"], 8)
        self.assertEqual(
            (totals["approved"], totals["pending"], totals["rejected"], totals["cancelled"]), (5, 1, 1, 1)
        )
        self.assertEqual(totals["approved_days"], "13.00")
        self.assertEqual(totals["on_leave_today"], 2)  # Eli and Mira are away on 2 March
        self.assertEqual({row["employee"] for row in data["on_leave_today"]}, {"Eli Employee", "Mira Manager"})

    def test_overview_includes_yearly_usage_for_five_years(self):
        yearly = {row["year"]: row for row in self.get("overview").data["yearly_usage"]}
        self.assertEqual(sorted(yearly), [2023, 2024, 2025, 2026, 2027])
        self.assertEqual((yearly[2027]["days"], yearly[2027]["applications"]), ("13.00", 5))
        self.assertEqual(yearly[2026]["days"], "0.00")

    def test_monthly_report_is_zero_filled_and_describes_approved_leave_by_default(self):
        response = self.get("monthly")
        self.assertEqual(response.data["status"], "APPROVED")
        months = {row["month"]: row for row in response.data["months"]}
        self.assertEqual(len(months), 12)
        self.assertEqual((months["2027-03"]["days"], months["2027-03"]["applications"]), ("11.00", 4))
        self.assertEqual((months["2027-04"]["days"], months["2027-04"]["applications"]), ("2.00", 1))
        self.assertEqual((months["2027-01"]["days"], months["2027-01"]["applications"]), ("0.00", 0))

    def test_monthly_report_can_describe_another_status(self):
        response = self.get("monthly", status="PENDING")
        months = {row["month"]: row for row in response.data["months"]}
        self.assertEqual(response.data["status"], "PENDING")
        self.assertEqual((months["2027-04"]["days"], months["2027-04"]["applications"]), ("3.00", 1))
        self.assertEqual(months["2027-03"]["days"], "0.00")

    def test_department_report(self):
        rows = {row["department"]: row for row in self.get("department").data["departments"]}
        it, finance = rows["Information Technology"], rows["Finance"]
        self.assertEqual((it["employees"], it["applications"], it["days"], it["average_days_per_employee"]), (3, 3, "8.00", "2.67"))
        self.assertEqual((finance["employees"], finance["applications"], finance["days"], finance["average_days_per_employee"]), (2, 2, "5.00", "2.50"))

    def test_leave_type_distribution(self):
        response = self.get("leave-types")
        self.assertEqual(response.data["total_days"], "13.00")
        rows = {row["leave_type"]: row for row in response.data["leave_types"]}
        self.assertEqual((rows["Annual Leave"]["days"], rows["Annual Leave"]["applications"]), ("9.00", 3))
        self.assertEqual(rows["Annual Leave"]["share_percent"], 69.2)
        self.assertEqual(rows["Sick Leave"]["share_percent"], 15.4)
        self.assertEqual(rows["Unpaid Leave"]["days"], "2.00")

    def test_filters_narrow_every_report(self):
        by_department = self.get("overview", department=self.finance.pk).data
        self.assertEqual(by_department["totals"]["approved_days"], "5.00")
        self.assertEqual(by_department["totals"]["employees"], 2)

        by_type = {row["month"]: row for row in self.get("monthly", leave_type=self.sick.pk).data["months"]}
        self.assertEqual((by_type["2027-03"]["days"], by_type["2027-04"]["days"]), ("2.00", "0.00"))

        april = self.get("monthly", start_date="2027-04-01", end_date="2027-04-30").data["months"]
        self.assertEqual([(row["month"], row["days"]) for row in april], [("2027-04", "2.00")])

    def test_invalid_filters_are_rejected(self):
        bad_filters = [
            {"start_date": "2027-05-01", "end_date": "2027-04-01"},
            {"start_date": "2020-01-01", "end_date": "2027-01-01"},  # longer than five years
            {"status": "MAYBE"},
            {"department": "abc"},
            {"leave_type": "0"},
            {"start_date": "not-a-date"},
        ]
        for params in bad_filters:
            self.assertEqual(self.get("monthly", **params).status_code, 400, params)

    def test_reports_are_for_hr_only(self):
        for person in (self.emp, self.mgr):
            for name in ("overview", "monthly", "department", "leave-types", "export"):
                self.assertEqual(self.as_user(person).get(f"{REPORTS}{name}/").status_code, 403, (person, name))
        self.assertEqual(APIClient().get(f"{REPORTS}overview/").status_code, 401)

    def test_the_numbers_come_from_the_database_not_from_fixed_values(self):
        before = self.get("overview").data["totals"]["approved_days"]
        make_application(self.emp2, self.annual, date(2027, 4, 19), date(2027, 4, 20), status=Status.APPROVED)
        after = self.get("overview").data["totals"]["approved_days"]
        self.assertEqual((before, after), ("13.00", "15.00"))


class CsvExportTests(ReportTestCase):
    def rows(self, **params):
        response = self.get("export", **params)
        self.assertEqual(response.status_code, 200)
        return response, list(csv.reader(io.StringIO(response.content.decode("utf-8-sig"))))

    def test_export_is_a_csv_download_with_one_row_per_matching_application(self):
        response, rows = self.rows()
        self.assertTrue(response["Content-Type"].startswith("text/csv"))
        self.assertIn("leave-report-2027-03-02.csv", response["Content-Disposition"])
        self.assertEqual(rows[0][:3], ["Application ID", "Employee code", "Employee"])
        self.assertEqual(len(rows) - 1, 8)  # every status by default

        _, approved_only = self.rows(status="APPROVED")
        self.assertEqual(len(approved_only) - 1, 5)
        _, finance_only = self.rows(status="APPROVED", department=self.finance.pk)
        self.assertEqual(len(finance_only) - 1, 2)

    def test_export_never_contains_leave_reasons(self):
        response, rows = self.rows()
        self.assertNotIn("Test reason", response.content.decode("utf-8"))
        self.assertNotIn("Reason", rows[0])

    def test_spreadsheet_formulas_in_names_are_neutralised(self):
        self.emp.full_name = '=HYPERLINK("http://evil.example")'
        self.emp.save()
        _, rows = self.rows()
        cells = [cell for row in rows for cell in row]
        self.assertTrue(any(cell.startswith("'=HYPERLINK") for cell in cells))
        self.assertFalse(any(cell.startswith("=") for cell in cells))


class DashboardTests(ReportTestCase):
    def test_employee_dashboard(self):
        self.bal_emp_annual.used_days = 3
        self.bal_emp_annual.save()
        self.bal_emp_sick.used_days = 2
        self.bal_emp_sick.save()
        response = self.as_user(self.emp).get(DASHBOARD)
        self.assertEqual(response.status_code, 200, response.data)
        data = response.data
        self.assertEqual((data["role"], data["year"]), ("EMPLOYEE", 2027))
        leave = data["my_leave"]
        self.assertEqual((leave["allocated_days"], leave["used_days"], leave["remaining_days"]), ("28.00", "5.00", "23.00"))
        self.assertEqual(leave["pending_applications"], 1)
        self.assertEqual(leave["upcoming_leave"]["start_date"], "2027-03-01")
        self.assertEqual(leave["upcoming_leave"]["leave_type"], "Annual Leave")
        self.assertNotIn("team", data)
        self.assertNotIn("organization", data)

    def test_manager_dashboard(self):
        response = self.as_user(self.mgr).get(DASHBOARD)
        self.assertEqual(response.status_code, 200, response.data)
        team = response.data["team"]
        self.assertEqual(team["team_members"], 1)  # only Eli reports to Mira
        self.assertEqual(team["pending_requests"], 1)
        self.assertEqual(team["approved_requests"], 2)
        self.assertEqual(team["on_leave_today_count"], 1)
        self.assertEqual([row["employee"] for row in response.data["on_leave_today"]], ["Eli Employee"])
        self.assertEqual(response.data["my_leave"]["allocated_days"], "18.00")

    def test_hr_dashboard(self):
        make_application(self.mgr, self.annual, date(2027, 4, 19), date(2027, 4, 20))  # a manager request for HR
        response = self.as_user(self.hr).get(DASHBOARD)
        self.assertEqual(response.status_code, 200, response.data)
        organization = response.data["organization"]
        self.assertEqual(organization["total_employees"], 5)
        self.assertEqual(organization["total_departments"], 2)
        self.assertEqual(organization["pending_applications"], 2)
        self.assertEqual(organization["approved_applications"], 5)
        self.assertEqual(organization["rejected_applications"], 1)
        self.assertEqual(organization["awaiting_hr_decision"], 1)
        self.assertEqual(organization["on_leave_today_count"], 2)

    def test_dashboard_requires_login(self):
        self.assertEqual(APIClient().get(DASHBOARD).status_code, 401)

    def test_a_user_without_an_employee_profile_still_gets_a_dashboard(self):
        stranger = User.objects.create_user(email="noprofile@example.com", password=PASSWORD)
        client = APIClient()
        client.force_authenticate(stranger)
        response = client.get(DASHBOARD)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["my_leave"]["allocated_days"], "0.00")
        self.assertIsNone(response.data["my_leave"]["upcoming_leave"])