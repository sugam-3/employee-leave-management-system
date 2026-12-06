from datetime import date
from unittest.mock import patch

from rest_framework.test import APIClient

from leaves.factories import LeaveTestCase, make_application
from leaves.models import LeaveBalance
from notifications.models import Notification

LOGIN = "/api/v1/auth/login/"
FORGOT = "/api/v1/auth/forgot-password/"

PROTECTED_READS = [
    "/api/v1/auth/me/", "/api/v1/employees/", "/api/v1/departments/", "/api/v1/leave-types/",
    "/api/v1/leave-balances/", "/api/v1/leave-balances/my/", "/api/v1/leave-applications/",
    "/api/v1/leave-applications/my/", "/api/v1/approvals/pending/", "/api/v1/approvals/history/",
    "/api/v1/holidays/", "/api/v1/calendar/my/", "/api/v1/calendar/team/", "/api/v1/calendar/organization/",
    "/api/v1/notifications/", "/api/v1/notifications/unread-count/", "/api/v1/dashboard/",
    "/api/v1/reports/overview/", "/api/v1/reports/monthly/", "/api/v1/reports/department/",
    "/api/v1/reports/leave-types/", "/api/v1/reports/export/", "/api/v1/settings/organization/",
]

PROTECTED_WRITES = [
    ("post", "/api/v1/employees/"), ("post", "/api/v1/departments/"), ("post", "/api/v1/leave-types/"),
    ("post", "/api/v1/holidays/"), ("post", "/api/v1/leave-applications/"),
    ("post", "/api/v1/leave-balances/allocate/"), ("post", "/api/v1/approvals/1/approve/"),
    ("post", "/api/v1/approvals/1/reject/"), ("patch", "/api/v1/leave-applications/1/cancel/"),
    ("post", "/api/v1/notifications/mark-all-read/"), ("post", "/api/v1/auth/change-password/"),
    ("patch", "/api/v1/settings/organization/"),
]


class SecurityTests(LeaveTestCase):
    def test_every_data_endpoint_refuses_anonymous_users(self):
        anonymous = APIClient()
        for url in PROTECTED_READS:
            self.assertEqual(anonymous.get(url).status_code, 401, url)
        for method, url in PROTECTED_WRITES:
            self.assertEqual(getattr(anonymous, method)(url, {}, format="json").status_code, 401, (method, url))

    def test_login_is_rate_limited(self):
        client = APIClient()
        for _ in range(10):
            self.assertEqual(client.post(LOGIN, {"email": "emp@example.com", "password": "wrong"}, format="json").status_code, 401)
        self.assertEqual(client.post(LOGIN, {"email": "emp@example.com", "password": "wrong"}, format="json").status_code, 429)

    def test_password_reset_requests_are_rate_limited(self):
        client = APIClient()
        for _ in range(5):
            self.assertEqual(client.post(FORGOT, {"email": "emp@example.com"}, format="json").status_code, 200)
        self.assertEqual(client.post(FORGOT, {"email": "emp@example.com"}, format="json").status_code, 429)

    def test_a_server_crash_does_not_leak_internal_details(self):
        client = self.as_user(self.hr)
        client.raise_request_exception = False  # let us look at what a real visitor would receive
        secret = "the database password is hunter2"
        with patch("reports.services.overview", side_effect=RuntimeError(secret)):
            with self.assertLogs("django.request", level="ERROR"):
                response = client.get("/api/v1/reports/overview/")
        body = response.content.decode()
        self.assertEqual(response.status_code, 500)
        self.assertNotIn("hunter2", body)
        self.assertNotIn("Traceback", body)

    def test_people_cannot_reach_each_others_records_by_changing_ids(self):
        application = make_application(self.emp2, self.annual, date(2027, 3, 1), date(2027, 3, 3))
        balance = LeaveBalance.objects.get(employee=self.emp2, leave_type=self.annual)
        note = Notification.objects.create(user=self.emp2.user, title="Private", message="x")
        apps = f"/api/v1/leave-applications/{application.pk}/"

        # An employee from another team
        employee = self.as_user(self.emp)
        for method, url, expected in [
            ("get", apps, 404),
            ("get", f"{apps}attachment/", 404),
            ("patch", f"{apps}cancel/", 404),
            ("get", f"/api/v1/employees/{self.emp2.pk}/", 403),
            ("get", f"/api/v1/leave-balances/{balance.pk}/", 403),
            ("get", f"/api/v1/approvals/{application.pk}/", 403),
            ("post", f"/api/v1/approvals/{application.pk}/approve/", 403),
            ("patch", f"/api/v1/notifications/{note.pk}/read/", 404),
        ]:
            self.assertEqual(getattr(employee, method)(url, {}, format="json").status_code, expected, (method, url))

        # A manager of a different team
        manager = self.as_user(self.mgr)
        for method, url in [
            ("get", apps),
            ("get", f"/api/v1/approvals/{application.pk}/"),
            ("post", f"/api/v1/approvals/{application.pk}/approve/"),
            ("get", f"/api/v1/employees/{self.emp2.pk}/"),
            ("get", f"/api/v1/leave-balances/{balance.pk}/"),
        ]:
            self.assertEqual(getattr(manager, method)(url, {}, format="json").status_code, 404, (method, url))

    def test_responses_carry_browser_security_headers(self):
        response = self.as_user(self.emp).get("/api/v1/auth/me/")
        self.assertEqual(response["X-Content-Type-Options"], "nosniff")
        self.assertEqual(response["X-Frame-Options"], "DENY")
        self.assertIn("Referrer-Policy", response)