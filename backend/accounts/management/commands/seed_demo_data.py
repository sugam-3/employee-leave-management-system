import secrets
from datetime import date, timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import User
from departments.models import Department
from employees.models import Employee
from leaves.approvals import approve_leave_application, reject_leave_application
from leaves.models import Holiday, LeaveApplication, LeaveBalance, LeaveType, OrganizationSettings
from leaves.services import cancel_leave_application, submit_leave_application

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

# (applicant, leave type, year, month, start offset in days from the month's first Monday, working days,
#  outcome, reviewer, reason, reviewer remark). Offsets and lengths keep every request inside Mon-Fri.
SAMPLE_APPLICATIONS = [
    ("employee@example.com", "Annual Leave", "this", 3, 0, 5, "approved", "manager@example.com", "Family trip to the hills", "Enjoy your holiday!"),
    ("employee2@example.com", "Casual Leave", "this", 5, 0, 2, "approved", "manager@example.com", "Personal errands", "Approved."),
    ("employee3@example.com", "Unpaid Leave", "this", 9, 0, 2, "approved", "manager@example.com", "Extended weekend for a family event", "Approved as unpaid leave."),
    ("employee5@example.com", "Annual Leave", "this", 7, 0, 3, "approved", "manager2@example.com", "Summer break", "Have a good rest."),
    ("employee7@example.com", "Emergency Leave", "this", 2, 1, 1, "approved", "manager2@example.com", "Urgent family matter", "Take care."),
    ("manager@example.com", "Annual Leave", "this", 8, 0, 3, "approved", "admin@example.com", "Short vacation", "Approved by HR."),
    ("employee4@example.com", "Annual Leave", "this", 6, 0, 5, "rejected", "manager@example.com", "Week-long trip", "We have a project deadline that week."),
    ("employee8@example.com", "Unpaid Leave", "this", 4, 0, 3, "rejected", "manager2@example.com", "Personal travel", "We need coverage that week."),
    ("employee2@example.com", "Annual Leave", "this", 10, 1, 2, "cancelled", None, "Plans changed later", ""),
    ("employee@example.com", "Annual Leave", "next", 1, 0, 3, "pending", None, "New year trip", ""),
    ("employee3@example.com", "Casual Leave", "next", 2, 0, 2, "pending", None, "Moving to a new apartment", ""),
    ("employee6@example.com", "Annual Leave", "next", 1, 1, 4, "pending", None, "Visiting family abroad", ""),
    ("manager2@example.com", "Annual Leave", "next", 3, 0, 2, "pending", None, "Conference travel", ""),
]


def first_monday(year, month):
    first = date(year, month, 1)
    return first + timedelta(days=(7 - first.weekday()) % 7)


class Command(BaseCommand):
    help = (
        "Create demo departments, users, employees, leave types, balances, holidays and sample "
        "leave applications. LOCAL DEVELOPMENT ONLY."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--password",
            help="Set this password on ALL demo accounts. Without it, only newly created accounts get a random password.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Demo data can only be created when DJANGO_DEBUG=True.")

        today = date.today()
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
            user.is_staff = role == HR  # HR admins may open the Django admin site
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
        leave_types = {}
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
            leave_types[name] = leave_type

        holidays = [
            ("Year-End Holiday", date(today.year, 12, 25)),
            ("New Year's Day", date(today.year + 1, 1, 1)),
            ("Labour Day", date(today.year + 1, 5, 1)),
        ]
        for name, holiday_date in holidays:
            Holiday.objects.get_or_create(date=holiday_date, defaults={"name": name})

        balances_created = 0
        for employee in employees.values():
            for leave_type in leave_types.values():
                for year in (today.year, today.year + 1):
                    _, created = LeaveBalance.objects.get_or_create(
                        employee=employee,
                        leave_type=leave_type,
                        year=year,
                        defaults={"allocated_days": leave_type.annual_allowance},
                    )
                    balances_created += int(created)

        samples_created = self.create_sample_applications(today, employees, leave_types)

        self.stdout.write(self.style.SUCCESS("Demo data is ready."))
        self.stdout.write(
            f"Leave setup: {len(leave_types)} leave types, {len(holidays)} holidays, {balances_created} new balance rows."
        )
        if samples_created:
            self.stdout.write(f"Sample leave applications created: {samples_created} (pending, approved, rejected, cancelled).")
        else:
            self.stdout.write("Sample leave applications already exist, so none were added.")

        if explicit_password:
            self.stdout.write(f"\nPassword for ALL demo accounts: {explicit_password}")
        elif created_accounts:
            self.stdout.write(
                f"\nPassword for the {created_accounts} NEW demo account(s) (local development only): {generated_password}"
            )
        else:
            self.stdout.write("\nAll demo accounts already existed, so their passwords were not changed.")

        self.stdout.write(f"\n{'EMAIL':28}{'ROLE':12}NAME")
        for email, role, _, full_name, *_ in PEOPLE:
            self.stdout.write(f"{email:28}{role:12}{full_name}")
        self.stdout.write(
            self.style.WARNING("\nUse --password YourOwnPassword1! to set a known password on every demo account.")
        )

    def create_sample_applications(self, today, employees, leave_types):
        """Sample requests go through the REAL services, so balances, logs and notifications are genuine."""
        reasons = {row[8] for row in SAMPLE_APPLICATIONS}
        if LeaveApplication.objects.filter(reason__in=reasons).exists():
            return 0

        created = 0
        for email, type_name, which, month, offset, days, outcome, reviewer_email, reason, remark in SAMPLE_APPLICATIONS:
            year = today.year if which == "this" else today.year + 1
            start = first_monday(year, month) + timedelta(days=offset)
            end = start + timedelta(days=days - 1)
            applicant = employees[email]

            application = submit_leave_application(
                employee=applicant,
                leave_type=leave_types[type_name],
                start_date=start,
                end_date=end,
                reason=reason,
            )
            if outcome == "approved":
                approve_leave_application(application.pk, employees[reviewer_email].user, remark)
            elif outcome == "rejected":
                reject_leave_application(application.pk, employees[reviewer_email].user, remark)
            elif outcome == "cancelled":
                cancel_leave_application(application.pk, applicant.user, "Plans changed")
            created += 1
        return created