import secrets
from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import User
from departments.models import Department
from employees.models import Employee
from leaves.models import Holiday, LeaveBalance, LeaveType, OrganizationSettings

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

# (name, description, yearly allowance, paid, requires a supporting document)
LEAVE_TYPES = [
    ("Annual Leave", "Planned time off.", 18, True, False),
    ("Sick Leave", "Illness or medical appointments. A medical document is required.", 10, True, True),
    ("Casual Leave", "Short personal time off.", 7, True, False),
    ("Emergency Leave", "Urgent, unforeseen circumstances.", 3, True, False),
    ("Unpaid Leave", "Leave without pay. Needs no balance.", 0, False, False),
]

HOLIDAYS = [
    ("Christmas Day", date(2026, 12, 25)),
    ("New Year's Day", date(2027, 1, 1)),
    ("Labour Day", date(2027, 5, 1)),
]


class Command(BaseCommand):
    help = "Create demo departments, users, employees, leave types, balances and holidays. LOCAL DEVELOPMENT ONLY."

    def add_arguments(self, parser):
        parser.add_argument(
            "--password",
            help="Set this password on ALL demo accounts. Without it, only newly created accounts get a random password.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Demo data can only be created when DJANGO_DEBUG=True.")

        explicit_password = options["password"]
        generated_password = secrets.token_urlsafe(12)
        created_accounts = 0

        departments = {}
        for name, description in DEPARTMENTS:
            department, _ = Department.objects.get_or_create(name=name, defaults={"description": description})
            departments[name] = department

        employees = {}
        for email, role, code, full_name, dept_name, job_title, manager_email, hired in PEOPLE:
            user, created = User.objects.get_or_create(email=email, defaults={"role": role})
            user.role = role
            user.is_active = True
            user.is_staff = role == HR
            if created or explicit_password:
                user.set_password(explicit_password or generated_password)
            user.save()
            created_accounts += int(created)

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

        # Leave setup (existing values are kept, so HR edits are never overwritten)
        OrganizationSettings.load()
        leave_types = []
        for name, description, allowance, is_paid, needs_document in LEAVE_TYPES:
            leave_type, _ = LeaveType.objects.get_or_create(
                name=name,
                defaults={
                    "description": description,
                    "annual_allowance": allowance,
                    "is_paid": is_paid,
                    "requires_attachment": needs_document,
                },
            )
            leave_types.append(leave_type)

        for name, holiday_date in HOLIDAYS:
            Holiday.objects.get_or_create(date=holiday_date, defaults={"name": name})

        this_year = date.today().year
        balances_created = 0
        for employee in employees.values():
            for leave_type in leave_types:
                for year in (this_year, this_year + 1):
                    _, created = LeaveBalance.objects.get_or_create(
                        employee=employee,
                        leave_type=leave_type,
                        year=year,
                        defaults={"allocated_days": leave_type.annual_allowance},
                    )
                    balances_created += int(created)

        self.stdout.write(self.style.SUCCESS("Demo data is ready."))
        self.stdout.write(
            f"Leave setup: {len(leave_types)} leave types, {len(HOLIDAYS)} holidays, "
            f"{balances_created} new balance rows for {this_year} and {this_year + 1}."
        )

        if explicit_password:
            self.stdout.write(f"\nPassword for ALL demo accounts: {explicit_password}")
        elif created_accounts:
            self.stdout.write(
                f"\nPassword for the {created_accounts} NEW demo account(s) "
                f"(local development only): {generated_password}"
            )
        else:
            self.stdout.write("\nAll demo accounts already existed, so their passwords were not changed.")

        self.stdout.write(f"\n{'EMAIL':28}{'ROLE':12}NAME")
        for email, role, _, full_name, *_ in PEOPLE:
            self.stdout.write(f"{email:28}{role:12}{full_name}")
        self.stdout.write(
            self.style.WARNING("\nUse --password YourOwnPassword1! to set a known password on every demo account.")
        )