from decimal import Decimal

from leaves.factories import LeaveTestCase
from leaves.models import LeaveType, OrganizationSettings

URL = "/api/v1/leave-types/"
SETTINGS_URL = "/api/v1/settings/organization/"


class LeaveTypeTests(LeaveTestCase):
    def test_hr_can_create_a_leave_type(self):
        payload = {
            "name": "Study Leave", "description": "Exams", "annual_allowance": "5",
            "is_paid": True, "requires_attachment": True,
        }
        response = self.as_user(self.hr).post(URL, payload, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        leave_type = LeaveType.objects.get(name="Study Leave")
        self.assertEqual(leave_type.annual_allowance, Decimal("5.00"))
        self.assertTrue(leave_type.is_active)

    def test_duplicate_name_is_rejected_ignoring_case(self):
        response = self.as_user(self.hr).post(URL, {"name": "annual  leave", "annual_allowance": "1"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("name", response.data)

    def test_negative_allowance_is_rejected(self):
        response = self.as_user(self.hr).post(URL, {"name": "Odd Leave", "annual_allowance": "-1"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("annual_allowance", response.data)

    def test_employees_only_see_active_types(self):
        self.unpaid.is_active = False
        self.unpaid.save()
        response = self.as_user(self.emp).get(URL)
        self.assertEqual({t["name"] for t in response.data["results"]}, {"Annual Leave", "Sick Leave"})

    def test_hr_sees_inactive_types_too(self):
        self.unpaid.is_active = False
        self.unpaid.save()
        self.assertEqual(self.as_user(self.hr).get(URL).data["count"], 3)

    def test_only_hr_can_change_leave_types(self):
        employee = self.as_user(self.emp)
        self.assertEqual(employee.post(URL, {"name": "X Leave", "annual_allowance": "1"}, format="json").status_code, 403)
        self.assertEqual(employee.patch(f"{URL}{self.annual.pk}/", {"annual_allowance": "99"}, format="json").status_code, 403)

    def test_delete_deactivates_instead_of_deleting(self):
        response = self.as_user(self.hr).delete(f"{URL}{self.unpaid.pk}/")
        self.assertEqual(response.status_code, 204)
        self.unpaid.refresh_from_db()
        self.assertFalse(self.unpaid.is_active)


class OrganizationSettingsTests(LeaveTestCase):
    def test_any_user_can_read_working_days(self):
        response = self.as_user(self.emp).get(SETTINGS_URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["working_days"], [0, 1, 2, 3, 4])

    def test_hr_can_change_working_days(self):
        response = self.as_user(self.hr).patch(SETTINGS_URL, {"working_days": [6, 0, 1, 2, 3]}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(OrganizationSettings.load().working_days, [0, 1, 2, 3, 6])

    def test_employee_cannot_change_working_days(self):
        response = self.as_user(self.emp).patch(SETTINGS_URL, {"working_days": [0]}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_invalid_working_days_are_rejected(self):
        hr = self.as_user(self.hr)
        for bad in ([], [7], [1, 1]):
            self.assertEqual(hr.patch(SETTINGS_URL, {"working_days": bad}, format="json").status_code, 400)