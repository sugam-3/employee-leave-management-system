from datetime import date

from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken

from accounts.models import User
from departments.models import Department
from employees.models import Employee
from notifications.models import Notification

PASSWORD = "Str0ng-Test-Pass!"  # used only inside automated tests
NEW_PASSWORD = "Str0ng-New-Pass-1!"
FAST_HASHER = override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])

HR, MGR, EMP = User.Role.HR_ADMIN, User.Role.MANAGER, User.Role.EMPLOYEE
URL = "/api/v1/employees/"
LOGIN = "/api/v1/auth/login/"


def detail(pk):
    return f"{URL}{pk}/"


def ids(response):
    return [item["id"] for item in response.data["results"]]


def make_person(email, role, code, name, department, manager=None):
    user = User.objects.create_user(email=email, password=PASSWORD, role=role)
    return Employee.objects.create(
        user=user, employee_code=code, full_name=name, department=department,
        manager=manager, job_title="Staff", hire_date=date(2024, 1, 1),
    )


@FAST_HASHER
class EmployeeApiBase(TestCase):
    def setUp(self):
        cache.clear()
        self.it = Department.objects.create(name="Information Technology")
        self.finance = Department.objects.create(name="Finance")
        self.hr = make_person("hr@example.com", HR, "EMP001", "Hana HR", self.it)
        self.mgr = make_person("mgr@example.com", MGR, "EMP002", "Mira Manager", self.it)
        self.mgr2 = make_person("mgr2@example.com", MGR, "EMP003", "Omar Manager", self.finance)
        self.emp = make_person("emp@example.com", EMP, "EMP004", "Eli Employee", self.it, self.mgr)
        self.emp2 = make_person("emp2@example.com", EMP, "EMP005", "Sara Khan", self.finance, self.mgr2)
        self.client = self.as_user(self.hr)

    def as_user(self, person):
        client = APIClient()
        client.force_authenticate(person.user)
        return client

    def new_payload(self, **overrides):
        data = {
            "email": "new.person@example.com",
            "password": NEW_PASSWORD,
            "role": "EMPLOYEE",
            "employee_code": "EMP100",
            "full_name": "New Person",
            "phone": "+977 9800000000",
            "department": self.it.pk,
            "job_title": "Analyst",
            "hire_date": "2026-01-05",
            "manager": self.mgr.pk,
        }
        data.update(overrides)
        return data


class EmployeeCreateTests(EmployeeApiBase):
    def test_hr_can_create_employee(self):
        response = self.client.post(URL, self.new_payload(), format="json")
        self.assertEqual(response.status_code, 201, response.data)
        user = User.objects.get(email="new.person@example.com")
        self.assertNotEqual(user.password, NEW_PASSWORD)  # stored hashed
        self.assertTrue(user.check_password(NEW_PASSWORD))
        self.assertEqual(user.employee.manager, self.mgr)
        self.assertEqual(response.data["department"]["name"], "Information Technology")
        self.assertEqual(
            Notification.objects.filter(user=self.hr.user, title="Employee account created").count(), 1
        )

    def test_new_account_can_log_in(self):
        self.client.post(URL, self.new_payload(), format="json")
        response = APIClient().post(
            LOGIN, {"email": "new.person@example.com", "password": NEW_PASSWORD}, format="json"
        )
        self.assertEqual(response.status_code, 200)

    def test_duplicate_email_is_rejected_ignoring_case(self):
        response = self.client.post(URL, self.new_payload(email="EMP@Example.com"), format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.data)

    def test_duplicate_employee_code_is_rejected_ignoring_case(self):
        response = self.client.post(URL, self.new_payload(employee_code="emp004"), format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("employee_code", response.data)

    def test_weak_password_is_rejected(self):
        response = self.client.post(URL, self.new_payload(password="12345678"), format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.data)

    def test_password_is_required_when_creating(self):
        payload = self.new_payload()
        del payload["password"]
        response = self.client.post(URL, payload, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.data)

    def test_reporting_manager_must_have_the_manager_role(self):
        response = self.client.post(URL, self.new_payload(manager=self.emp.pk), format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("manager", response.data)

    def test_only_employees_may_have_a_reporting_manager(self):
        response = self.client.post(URL, self.new_payload(role="MANAGER"), format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("manager", response.data)

    def test_manager_can_be_created_without_a_reporting_manager(self):
        response = self.client.post(URL, self.new_payload(role="MANAGER", manager=None), format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["role"], "MANAGER")

    def test_inactive_department_is_rejected(self):
        self.finance.is_active = False
        self.finance.save()
        response = self.client.post(URL, self.new_payload(department=self.finance.pk), format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("department", response.data)

    def test_invalid_phone_is_rejected(self):
        response = self.client.post(URL, self.new_payload(phone="call me"), format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("phone", response.data)


class EmployeeUpdateTests(EmployeeApiBase):
    def test_patch_changes_only_the_given_fields(self):
        response = self.client.patch(
            detail(self.emp.pk), {"job_title": "Senior Engineer", "phone": "01 234 5678"}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.data)
        employee = Employee.objects.get(pk=self.emp.pk)
        self.assertEqual(employee.job_title, "Senior Engineer")
        self.assertEqual(employee.full_name, "Eli Employee")

    def test_put_replaces_the_profile(self):
        payload = {
            "email": "eli.new@example.com", "role": "EMPLOYEE", "employee_code": "EMP004",
            "full_name": "Eli Renamed", "department": self.finance.pk, "job_title": "Lead",
            "hire_date": "2023-03-01", "manager": self.mgr2.pk,
        }
        response = self.client.put(detail(self.emp.pk), payload, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        employee = Employee.objects.get(pk=self.emp.pk)
        self.assertEqual(employee.department, self.finance)
        self.assertEqual(employee.manager, self.mgr2)
        self.assertEqual(employee.user.email, "eli.new@example.com")

    def test_email_change_is_lowercased_and_must_stay_unique(self):
        clash = self.client.patch(detail(self.emp.pk), {"email": "MGR@example.com"}, format="json")
        self.assertEqual(clash.status_code, 400)
        ok = self.client.patch(detail(self.emp.pk), {"email": "Eli.New@Example.com"}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(User.objects.get(pk=self.emp.user_id).email, "eli.new@example.com")

    def test_password_cannot_be_changed_here(self):
        response = self.client.patch(detail(self.emp.pk), {"password": NEW_PASSWORD}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.data)

    def test_promoting_an_employee_to_manager_clears_their_reporting_manager(self):
        response = self.client.patch(detail(self.emp.pk), {"role": "MANAGER"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        employee = Employee.objects.get(pk=self.emp.pk)
        self.assertEqual(employee.user.role, MGR)
        self.assertIsNone(employee.manager)

    def test_cannot_demote_a_manager_who_has_direct_reports(self):
        response = self.client.patch(detail(self.mgr.pk), {"role": "EMPLOYEE"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("role", response.data)

    def test_cannot_change_your_own_role(self):
        response = self.client.patch(detail(self.hr.pk), {"role": "MANAGER"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("role", response.data)


class EmployeeDeactivationTests(EmployeeApiBase):
    def test_patch_is_active_false_blocks_login_but_keeps_the_record(self):
        response = self.client.patch(detail(self.emp.pk), {"is_active": False}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["is_active"])
        login = APIClient().post(LOGIN, {"email": "emp@example.com", "password": PASSWORD}, format="json")
        self.assertEqual(login.status_code, 403)
        self.assertTrue(Employee.objects.filter(pk=self.emp.pk).exists())

    def test_delete_deactivates_instead_of_deleting(self):
        response = self.client.delete(detail(self.emp.pk))
        self.assertEqual(response.status_code, 204)
        self.assertTrue(Employee.objects.filter(pk=self.emp.pk).exists())
        self.assertFalse(User.objects.get(pk=self.emp.user_id).is_active)

    def test_deactivation_signs_the_user_out_everywhere(self):
        session = APIClient()
        self.assertEqual(
            session.post(LOGIN, {"email": "emp@example.com", "password": PASSWORD}, format="json").status_code, 200
        )
        self.assertEqual(session.get("/api/v1/auth/me/").status_code, 200)
        self.client.delete(detail(self.emp.pk))
        self.assertEqual(session.get("/api/v1/auth/me/").status_code, 401)
        self.assertEqual(session.post("/api/v1/auth/refresh/").status_code, 401)
        self.assertTrue(BlacklistedToken.objects.exists())

    def test_cannot_deactivate_yourself(self):
        response = self.client.patch(detail(self.hr.pk), {"is_active": False}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.client.delete(detail(self.hr.pk)).status_code, 400)

    def test_cannot_deactivate_a_manager_with_active_reports_until_they_are_reassigned(self):
        blocked = self.client.patch(detail(self.mgr.pk), {"is_active": False}, format="json")
        self.assertEqual(blocked.status_code, 400)
        self.assertIn("is_active", blocked.data)
        self.client.patch(detail(self.emp.pk), {"manager": self.mgr2.pk}, format="json")
        allowed = self.client.patch(detail(self.mgr.pk), {"is_active": False}, format="json")
        self.assertEqual(allowed.status_code, 200)

    def test_deactivated_employee_can_be_reactivated(self):
        self.client.delete(detail(self.emp.pk))
        response = self.client.patch(detail(self.emp.pk), {"is_active": True}, format="json")
        self.assertEqual(response.status_code, 200)
        login = APIClient().post(LOGIN, {"email": "emp@example.com", "password": PASSWORD}, format="json")
        self.assertEqual(login.status_code, 200)


class EmployeeAccessTests(EmployeeApiBase):
    def test_anonymous_requests_are_rejected(self):
        self.assertEqual(APIClient().get(URL).status_code, 401)

    def test_employee_role_cannot_list(self):
        self.assertEqual(self.as_user(self.emp).get(URL).status_code, 403)

    def test_employee_role_cannot_create(self):
        response = self.as_user(self.emp).post(URL, self.new_payload(), format="json")
        self.assertEqual(response.status_code, 403)

    def test_manager_sees_only_their_direct_reports(self):
        response = self.as_user(self.mgr).get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(ids(response), [self.emp.pk])

    def test_manager_cannot_open_another_managers_employee(self):
        manager_client = self.as_user(self.mgr)
        self.assertEqual(manager_client.get(detail(self.emp.pk)).status_code, 200)
        self.assertEqual(manager_client.get(detail(self.emp2.pk)).status_code, 404)

    def test_manager_cannot_change_anything(self):
        manager_client = self.as_user(self.mgr)
        self.assertEqual(manager_client.post(URL, self.new_payload(), format="json").status_code, 403)
        self.assertEqual(manager_client.patch(detail(self.emp.pk), {"job_title": "X"}, format="json").status_code, 403)
        self.assertEqual(manager_client.delete(detail(self.emp.pk)).status_code, 403)

    def test_hr_sees_everyone(self):
        self.assertEqual(self.client.get(URL).data["count"], 5)


class EmployeeListTests(EmployeeApiBase):
    def test_search_by_name_code_and_email(self):
        self.assertEqual(ids(self.client.get(URL, {"search": "sara"})), [self.emp2.pk])
        self.assertEqual(ids(self.client.get(URL, {"search": "EMP004"})), [self.emp.pk])
        self.assertEqual(ids(self.client.get(URL, {"search": "emp2@example.com"})), [self.emp2.pk])

    def test_filter_by_department(self):
        response = self.client.get(URL, {"department": self.finance.pk})
        self.assertEqual(sorted(ids(response)), sorted([self.mgr2.pk, self.emp2.pk]))

    def test_filter_by_status_and_role(self):
        self.emp2.user.is_active = False
        self.emp2.user.save()
        self.assertEqual(ids(self.client.get(URL, {"is_active": "false"})), [self.emp2.pk])
        managers = self.client.get(URL, {"role": "MANAGER"})
        self.assertEqual(sorted(ids(managers)), sorted([self.mgr.pk, self.mgr2.pk]))
        it_managers = self.client.get(URL, {"role": "MANAGER", "department": self.it.pk})
        self.assertEqual(ids(it_managers), [self.mgr.pk])

    def test_ordering_and_pagination(self):
        response = self.client.get(URL, {"ordering": "-full_name", "page_size": 2})
        self.assertEqual(response.data["count"], 5)
        self.assertEqual(len(response.data["results"]), 2)
        self.assertEqual(response.data["results"][0]["full_name"], "Sara Khan")
        self.assertIsNotNone(response.data["next"])