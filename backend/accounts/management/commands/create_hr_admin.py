import getpass
from datetime import date

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import User
from departments.models import Department
from employees.models import Employee


class Command(BaseCommand):
    help = "Create the first HR administrator (login account and employee profile together)."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True)
        parser.add_argument("--name", required=True, help="Full name, e.g. 'Hana Admin'")
        parser.add_argument("--code", default="HR001", help="Employee code (default HR001)")
        parser.add_argument("--department", default="Human Resources")
        parser.add_argument("--job-title", default="HR Administrator")
        parser.add_argument("--password", help="If omitted you are asked for it (recommended).")

    @transaction.atomic
    def handle(self, *args, **options):
        email = options["email"].strip().lower()
        if User.objects.filter(email=email).exists():
            raise CommandError(f"An account with the email {email} already exists.")

        password = options["password"]
        if not password:
            password = getpass.getpass("Password: ")
            if password != getpass.getpass("Password (again): "):
                raise CommandError("The two passwords do not match.")

        try:
            validate_password(password, User(email=email))
        except ValidationError as exc:
            raise CommandError(" ".join(exc.messages))

        department, _ = Department.objects.get_or_create(name=options["department"])
        user = User.objects.create_user(email=email, password=password, role=User.Role.HR_ADMIN)
        employee = Employee(
            user=user,
            employee_code=options["code"].strip().upper(),
            full_name=" ".join(options["name"].split()),
            department=department,
            job_title=options["job_title"],
            hire_date=date.today(),
        )
        try:
            employee.full_clean()
        except ValidationError as exc:
            raise CommandError("; ".join(f"{field}: {' '.join(errors)}" for field, errors in exc.message_dict.items()))
        employee.save()

        self.stdout.write(self.style.SUCCESS(f"HR administrator {email} was created."))