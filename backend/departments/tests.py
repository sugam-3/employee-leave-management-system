from datetime import date

from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from departments.models import Department
from employees.models import Employee

PASSWORD = "Str0ng-Test-Pass!"  # used only inside automated tests
FAST_HASHER = override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
URL = "/api/v1/departments/"


def detail(pk):
    return f"{URL}{pk}/"


def make_person(email, role, code, department):
    user = User.objects.create_user(email=email, password=PASSWORD, role=role)
    return Employee.objects.create(
        user=user, employee_code=code, full_name=email.split("@")[0].title(),
        department=department, job_title="Staff", hire_date=date(2024, 1, 1),
    )


@FAST_HASHER
class DepartmentApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.it = Department.objects.create(name="Information Technology", description="Software and support")
        self.finance = Department.objects.create(name="Finance")
        self.hr = make_person("hr@example.com", User.Role.HR_ADMIN, "EMP001", self.it)
        self.mgr = make_person("mgr@example.com", User.Role.MANAGER, "EMP002", self.it)
        self.emp = make_person("emp@example.com", User.Role.EMPLOYEE, "EMP003", self.it)
        self.client = APIClient()
        self.client.force_authenticate(self.hr.user)

    def test_hr_can_create_department(self):
        response = self.client.post(URL, {"name": "Marketing", "description": "Brand"}, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertTrue(Department.objects.get(name="Marketing").is_active)
        self.assertEqual(response.data["employee_count"], 0)

    def test_duplicate_name_is_rejected_ignoring_case(self):
        response = self.client.post(URL, {"name": "information  technology"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("name", response.data)

    def test_only_hr_can_use_the_api(self):
        for person in (self.emp, self.mgr):
            other = APIClient()
            other.force_authenticate(person.user)
            self.assertEqual(other.get(URL).status_code, 403)
            self.assertEqual(other.post(URL, {"name": "X Dept"}, format="json").status_code, 403)
        self.assertEqual(APIClient().get(URL).status_code, 401)

    def test_list_shows_active_employee_count(self):
        counts = {d["name"]: d["employee_count"] for d in self.client.get(URL).data["results"]}
        self.assertEqual(counts, {"Finance": 0, "Information Technology": 3})
        self.emp.user.is_active = False
        self.emp.user.save()
        counts = {d["name"]: d["employee_count"] for d in self.client.get(URL).data["results"]}
        self.assertEqual(counts["Information Technology"], 2)

    def test_cannot_deactivate_department_with_active_employees(self):
        patch = self.client.patch(detail(self.it.pk), {"is_active": False}, format="json")
        self.assertEqual(patch.status_code, 400)
        self.assertIn("is_active", patch.data)
        delete = self.client.delete(detail(self.it.pk))
        self.assertEqual(delete.status_code, 400)
        self.it.refresh_from_db()
        self.assertTrue(self.it.is_active)

    def test_delete_deactivates_an_empty_department_instead_of_removing_it(self):
        response = self.client.delete(detail(self.finance.pk))
        self.assertEqual(response.status_code, 204)
        self.finance.refresh_from_db()
        self.assertFalse(self.finance.is_active)

    def test_department_with_only_inactive_employees_can_be_deactivated(self):
        User.objects.filter(employee__department=self.it).update(is_active=False)
        self.assertEqual(self.client.delete(detail(self.it.pk)).status_code, 204)

    def test_inactive_department_can_be_reactivated(self):
        self.client.delete(detail(self.finance.pk))
        response = self.client.patch(detail(self.finance.pk), {"is_active": True}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["is_active"])

    def test_department_employees_endpoint(self):
        response = self.client.get(f"{detail(self.it.pk)}employees/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 3)
        self.assertEqual(self.client.get(f"{detail(self.finance.pk)}employees/").data["count"], 0)

    def test_search_and_status_filter(self):
        found = self.client.get(URL, {"search": "financ"}).data["results"]
        self.assertEqual([d["name"] for d in found], ["Finance"])
        self.client.delete(detail(self.finance.pk))
        inactive = self.client.get(URL, {"is_active": "false"}).data["results"]
        self.assertEqual([d["name"] for d in inactive], ["Finance"])