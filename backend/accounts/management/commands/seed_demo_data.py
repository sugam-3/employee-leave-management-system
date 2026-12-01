import secrets
from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import User
from departments.models import Department
from employees.models import Employee

HR = User.Role.HR_ADMIN
MGR = User.Role.MANAGER
EMP = User.Role.EMPLOYEE

DEPARTMENTS = [
    ("Human Resources", "People operations and leave administration."),
    ("Information Technology", "Software, infrastructure and support."),
    ("Finance", "Accounting, payroll and budgeting."),
    ("Marketing", "Brand, campaigns and communications."),
    ("Operations", "Day-to-day business operations."),
]

# (email, role, employee code, full name, department, job title, manager email, hire date)
# Managers must come before the employees who report to them.
PEOPLE = [
    ("admin@example.com", HR, "EMP001", "Hana Admin", "Human Resources", "HR Administrator", None, date(2020, 3, 2)),
    ("manager@example.com", MGR, "EMP002", "Mira Manager", "Information Technology", "Engineering Manager", None, date(2021, 5, 17)),
    ("manager2@example.com", MGR, "EMP003", "Omar Manager", "Finance", "Finance Manager", None, date(2021, 8, 9)),
    ("employee@example.com", EMP, "EMP004", "Eli Employee", "Information Technology", "Software Engineer", "manager@example.com", date(2022, 1, 10)),
    ("employee2@example.com", EMP, "EMP005", "Sara Khan", "Information Technology", "QA Engineer", "manager@example.com", date(2022, 6, 20)),
    ("employee3@example.com", EMP, "EMP006", "Liam Patel", "Information Technology", "DevOps Engineer", "manager@example.com", date(2023, 2, 6)),
    ("employee4@example.com", EMP, "EMP007", "Nora Ali", "Operations", "Operations Analyst", "manager@example.com", date(2023, 9, 1)),
    ("employee5@example.com", EMP, "EMP008", "Ravi Sharma", "Finance", "Accountant", "manager2@example.com", date(2022, 3, 14)),
    ("employee6@example.com", EMP, "EMP009", "Tina Lopez", "Finance", "Payroll Officer", "manager2@example.com", date(2023, 4, 3)),
    ("employee7@example.com", EMP, "EMP010", "Yusuf Demir", "Marketing", "Marketing Executive", "manager2@example.com", date(2024, 1, 22)),
    ("employee8@example.com", EMP, "EMP011", "Zoe Chen", "Marketing", "Content Writer", "manager2@example.com", date(2024, 7, 8)),
]


class Command(BaseCommand):
    help = "Create demo departments, users and employees. LOCAL DEVELOPMENT ONLY."

    def add_arguments(self, parser):
        parser.add_argument(
            "--password",
            help="Password for all demo accounts. If omitted, a random one is generated and printed.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Demo data can only be created when DJANGO_DEBUG=True.")

        password = options["password"] or secrets.token_urlsafe(12)

        departments = {}
        for name, description in DEPARTMENTS:
            department, _ = Department.objects.get_or_create(
                name=name, defaults={"description": description}
            )
            departments[name] = department

        employees = {}
        for email, role, code, full_name, dept_name, job_title, manager_email, hired in PEOPLE:
            user, _ = User.objects.get_or_create(email=email, defaults={"role": role})
            user.role = role
            user.is_active = True
            user.is_staff = role == HR  # HR admins may open the Django admin site
            user.set_password(password)
            user.save()

            employee = Employee.objects.filter(user=user).first() or Employee(user=user)
            employee.employee_code = code
            employee.full_name = full_name
            employee.department = departments[dept_name]
            employee.job_title = job_title
            employee.hire_date = hired
            employee.manager = employees.get(manager_email)
            employee.full_clean()  # runs the same validation rules as the admin and API
            employee.save()
            employees[email] = employee

        self.stdout.write(self.style.SUCCESS("Demo data is ready."))
        self.stdout.write(f"\nPassword for ALL demo accounts (local development only): {password}\n")
        self.stdout.write(f"{'EMAIL':28}{'ROLE':12}NAME")
        for email, role, _, full_name, *_ in PEOPLE:
            self.stdout.write(f"{email:28}{role:12}{full_name}")
        self.stdout.write(
            self.style.WARNING("\nThe password is shown only now. Re-run the command to set a new one.")
        )