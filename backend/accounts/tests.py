import re
from datetime import date, timedelta

from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.test import APIClient, APIRequestFactory, force_authenticate
from rest_framework.views import APIView

from accounts.models import PasswordResetToken, User
from accounts.permissions import IsEmployee, IsHRAdmin, IsManager, IsManagerOrHRAdmin
from departments.models import Department
from employees.models import Employee

PASSWORD = "Str0ng-Test-Pass!"  # used only inside automated tests
NEW_PASSWORD = "An0ther-Str0ng-Pass!"

CSRF_URL = "/api/v1/auth/csrf/"
LOGIN_URL = "/api/v1/auth/login/"
REFRESH_URL = "/api/v1/auth/refresh/"
LOGOUT_URL = "/api/v1/auth/logout/"
ME_URL = "/api/v1/auth/me/"
CHANGE_URL = "/api/v1/auth/change-password/"
FORGOT_URL = "/api/v1/auth/forgot-password/"
RESET_URL = "/api/v1/auth/reset-password/"

# A fast hasher keeps the test run short. It is used in tests only.
FAST_HASHER = override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])


def make_user(email="user@example.com", role=User.Role.EMPLOYEE, **extra):
    return User.objects.create_user(email=email, password=PASSWORD, role=role, **extra)


@FAST_HASHER
class BaseAuthTest(TestCase):
    def setUp(self):
        cache.clear()  # reset the rate-limit counters between tests
        self.client = APIClient()
        self.user = make_user()

    def login(self, client=None, email="user@example.com", password=PASSWORD, **headers):
        return (client or self.client).post(
            LOGIN_URL, {"email": email, "password": password}, format="json", **headers
        )


class LoginTests(BaseAuthTest):
    def test_login_sets_httponly_cookies_and_returns_no_tokens(self):
        response = self.login()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["user"]["email"], "user@example.com")
        self.assertEqual(response.data["user"]["role"], "EMPLOYEE")
        for name in ("elms_access", "elms_refresh"):
            self.assertTrue(response.cookies[name]["httponly"])
            self.assertEqual(response.cookies[name]["samesite"], "Lax")
        self.assertEqual(response.cookies["elms_refresh"]["path"], "/api/v1/auth/")
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)

    def test_wrong_password_is_rejected(self):
        response = self.login(password="wrong-password")
        self.assertEqual(response.status_code, 401)
        self.assertNotIn("elms_access", response.cookies)

    def test_unknown_email_gets_the_same_error_as_wrong_password(self):
        wrong_password = self.login(password="wrong-password")
        unknown_email = self.login(email="nobody@example.com")
        self.assertEqual(unknown_email.status_code, 401)
        self.assertEqual(wrong_password.data["detail"], unknown_email.data["detail"])

    def test_inactive_account_cannot_log_in(self):
        self.user.is_active = False
        self.user.save()
        response = self.login()
        self.assertEqual(response.status_code, 403)
        self.assertNotIn("elms_access", response.cookies)

    def test_email_is_case_insensitive(self):
        self.assertEqual(self.login(email="USER@Example.COM").status_code, 200)

    def test_missing_fields_are_rejected(self):
        response = self.client.post(LOGIN_URL, {}, format="json")
        self.assertEqual(response.status_code, 400)


class SessionTests(BaseAuthTest):
    def test_me_requires_login(self):
        self.assertEqual(self.client.get(ME_URL).status_code, 401)

    def test_me_returns_current_user(self):
        self.login()
        response = self.client.get(ME_URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["email"], "user@example.com")
        self.assertIsNone(response.data["employee"])  # no work profile yet

    def test_me_includes_employee_profile(self):
        department = Department.objects.create(name="Information Technology")
        Employee.objects.create(
            user=self.user, employee_code="EMP900", full_name="Test User",
            department=department, job_title="Developer", hire_date=date(2024, 1, 1),
        )
        self.login()
        employee = self.client.get(ME_URL).data["employee"]
        self.assertEqual(employee["employee_code"], "EMP900")
        self.assertEqual(employee["department"]["name"], "Information Technology")
        self.assertIsNone(employee["manager"])

    def test_refresh_issues_a_new_refresh_token(self):
        self.login()
        old = self.client.cookies["elms_refresh"].value
        response = self.client.post(REFRESH_URL)
        self.assertEqual(response.status_code, 200)
        self.assertNotEqual(self.client.cookies["elms_refresh"].value, old)
        self.assertEqual(self.client.get(ME_URL).status_code, 200)

    def test_used_refresh_token_cannot_be_reused(self):
        self.login()
        old = self.client.cookies["elms_refresh"].value
        self.client.post(REFRESH_URL)
        self.client.cookies["elms_refresh"] = old  # an attacker replays the old token
        self.assertEqual(self.client.post(REFRESH_URL).status_code, 401)

    def test_refresh_without_cookie_is_rejected(self):
        self.assertEqual(self.client.post(REFRESH_URL).status_code, 401)

    def test_deactivated_user_cannot_refresh(self):
        self.login()
        self.user.is_active = False
        self.user.save()
        self.assertEqual(self.client.post(REFRESH_URL).status_code, 401)

    def test_deactivated_user_loses_access_immediately(self):
        self.login()
        self.user.is_active = False
        self.user.save()
        self.assertEqual(self.client.get(ME_URL).status_code, 401)

    def test_logout_clears_cookies_and_blacklists_refresh_token(self):
        self.login()
        old = self.client.cookies["elms_refresh"].value
        self.assertEqual(self.client.post(LOGOUT_URL).status_code, 204)
        self.assertEqual(self.client.get(ME_URL).status_code, 401)
        self.client.cookies["elms_refresh"] = old
        self.assertEqual(self.client.post(REFRESH_URL).status_code, 401)


class CsrfTests(BaseAuthTest):
    def setUp(self):
        super().setUp()
        self.strict = APIClient(enforce_csrf_checks=True)  # behaves like a real browser

    def csrf_token(self):
        self.strict.get(CSRF_URL)
        return self.strict.cookies["csrftoken"].value

    def test_login_without_csrf_token_is_rejected(self):
        self.assertEqual(self.login(client=self.strict).status_code, 403)

    def test_login_with_csrf_token_works(self):
        response = self.login(client=self.strict, HTTP_X_CSRFTOKEN=self.csrf_token())
        self.assertEqual(response.status_code, 200)

    def test_authenticated_unsafe_request_needs_csrf_token(self):
        token = self.csrf_token()
        self.login(client=self.strict, HTTP_X_CSRFTOKEN=token)
        payload = {"old_password": PASSWORD, "new_password": NEW_PASSWORD, "confirm_password": NEW_PASSWORD}
        without = self.strict.post(CHANGE_URL, payload, format="json")
        self.assertEqual(without.status_code, 403)
        with_token = self.strict.post(CHANGE_URL, payload, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(with_token.status_code, 200)


class ChangePasswordTests(BaseAuthTest):
    def change(self, old=PASSWORD, new=NEW_PASSWORD, confirm=None):
        return self.client.post(
            CHANGE_URL,
            {"old_password": old, "new_password": new, "confirm_password": confirm or new},
            format="json",
        )

    def test_change_password_works_and_keeps_session(self):
        self.login()
        self.assertEqual(self.change().status_code, 200)
        self.assertEqual(self.client.get(ME_URL).status_code, 200)
        self.assertEqual(self.login(client=APIClient(), password=PASSWORD).status_code, 401)
        self.assertEqual(self.login(client=APIClient(), password=NEW_PASSWORD).status_code, 200)

    def test_wrong_current_password_is_rejected(self):
        self.login()
        self.assertEqual(self.change(old="not-my-password").status_code, 400)

    def test_weak_password_is_rejected(self):
        self.login()
        self.assertEqual(self.change(new="12345678").status_code, 400)

    def test_mismatched_confirmation_is_rejected(self):
        self.login()
        self.assertEqual(self.change(confirm="Different-Pass-123!").status_code, 400)

    def test_other_sessions_are_signed_out(self):
        other_device = APIClient()
        self.login(client=other_device)
        stolen_refresh = other_device.cookies["elms_refresh"].value
        self.login()
        self.change()
        other_device.cookies["elms_refresh"] = stolen_refresh
        self.assertEqual(other_device.post(REFRESH_URL).status_code, 401)

    def test_requires_login(self):
        self.assertEqual(self.change().status_code, 401)


class PasswordResetTests(BaseAuthTest):
    def forgot(self, email="user@example.com"):
        return self.client.post(FORGOT_URL, {"email": email}, format="json")

    def reset(self, token, password=NEW_PASSWORD):
        return self.client.post(
            RESET_URL,
            {"token": token, "new_password": password, "confirm_password": password},
            format="json",
        )

    def token_from_email(self, index=-1):
        return re.search(r"token=([A-Za-z0-9_\-]+)", mail.outbox[index].body).group(1)

    def test_existing_account_gets_one_email_and_only_the_hash_is_stored(self):
        response = self.forgot()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["user@example.com"])
        raw = self.token_from_email()
        stored = PasswordResetToken.objects.get(user=self.user)
        self.assertNotEqual(stored.token_hash, raw)
        self.assertEqual(len(stored.token_hash), 64)

    def test_unknown_email_gets_same_response_and_no_email(self):
        known = self.forgot()
        unknown = self.forgot("nobody@example.com")
        self.assertEqual(unknown.status_code, 200)
        self.assertEqual(known.data, unknown.data)
        self.assertEqual(len(mail.outbox), 1)  # only the known address

    def test_inactive_account_gets_no_email(self):
        self.user.is_active = False
        self.user.save()
        self.assertEqual(self.forgot().status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

    def test_valid_token_resets_password_and_logs_user_in_with_new_password(self):
        self.forgot()
        self.assertEqual(self.reset(self.token_from_email()).status_code, 200)
        self.assertEqual(self.login(password=PASSWORD).status_code, 401)
        self.assertEqual(self.login(password=NEW_PASSWORD).status_code, 200)

    def test_token_can_only_be_used_once(self):
        self.forgot()
        token = self.token_from_email()
        self.assertEqual(self.reset(token).status_code, 200)
        self.assertEqual(self.reset(token, "Yet-An0ther-Pass-9!").status_code, 400)

    def test_expired_token_is_rejected(self):
        self.forgot()
        token = self.token_from_email()
        PasswordResetToken.objects.update(expires_at=timezone.now() - timedelta(minutes=1))
        self.assertEqual(self.reset(token).status_code, 400)

    def test_invalid_token_is_rejected(self):
        self.assertEqual(self.reset("not-a-real-token").status_code, 400)

    def test_weak_new_password_is_rejected_and_token_survives(self):
        self.forgot()
        token = self.token_from_email()
        self.assertEqual(self.reset(token, "12345678").status_code, 400)
        self.assertEqual(self.reset(token).status_code, 200)

    def test_new_request_cancels_the_previous_link(self):
        self.forgot()
        self.forgot()
        self.assertEqual(self.reset(self.token_from_email(0)).status_code, 400)
        self.assertEqual(self.reset(self.token_from_email(1)).status_code, 200)

    def test_hourly_limit_per_account(self):
        for _ in range(4):
            self.assertEqual(self.forgot().status_code, 200)
        self.assertEqual(len(mail.outbox), 3)  # PASSWORD_RESET_MAX_PER_HOUR defaults to 3


@FAST_HASHER
class RolePermissionTests(TestCase):
    def call(self, permission_class, user=None):
        class Probe(APIView):
            permission_classes = [permission_class]

            def get(self, request):
                return Response({"ok": True})

        request = APIRequestFactory().get("/probe/")
        if user is not None:
            force_authenticate(request, user=user)
        return Probe.as_view()(request).status_code

    def setUp(self):
        self.employee = make_user("e@example.com", User.Role.EMPLOYEE)
        self.manager = make_user("m@example.com", User.Role.MANAGER)
        self.hr = make_user("h@example.com", User.Role.HR_ADMIN)

    def test_each_role_only_passes_its_own_permission(self):
        self.assertEqual(self.call(IsEmployee, self.employee), 200)
        self.assertEqual(self.call(IsEmployee, self.manager), 403)
        self.assertEqual(self.call(IsManager, self.manager), 200)
        self.assertEqual(self.call(IsManager, self.hr), 403)
        self.assertEqual(self.call(IsHRAdmin, self.hr), 200)
        self.assertEqual(self.call(IsHRAdmin, self.employee), 403)

    def test_manager_or_hr_permission(self):
        self.assertEqual(self.call(IsManagerOrHRAdmin, self.manager), 200)
        self.assertEqual(self.call(IsManagerOrHRAdmin, self.hr), 200)
        self.assertEqual(self.call(IsManagerOrHRAdmin, self.employee), 403)

    def test_anonymous_user_is_rejected(self):
        self.assertEqual(self.call(IsHRAdmin), 401)

    def test_inactive_user_is_rejected(self):
        self.hr.is_active = False
        self.assertEqual(self.call(IsHRAdmin, self.hr), 403)