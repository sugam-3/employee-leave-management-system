from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.exceptions import APIException, PermissionDenied

from .models import User


class InvalidCredentials(APIException):
    status_code = 401
    default_detail = "Invalid email or password."
    default_code = "invalid_credentials"


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]
        user = User.objects.filter(email=email).first()

        if user is None:
            User().set_password(password)  # spend similar time so timing does not reveal accounts
            raise InvalidCredentials()
        if not user.check_password(password):
            raise InvalidCredentials()
        # Only someone who knows the password learns that the account is deactivated
        if not user.is_active:
            raise PermissionDenied("This account has been deactivated. Please contact HR.")

        attrs["user"] = user
        return attrs


class CurrentUserSerializer(serializers.ModelSerializer):
    """What the frontend needs to know about the logged-in person."""

    employee = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "email", "role", "is_active", "employee")

    def get_employee(self, user):
        employee = getattr(user, "employee", None)  # None if the user has no profile yet
        if employee is None:
            return None
        manager = employee.manager
        return {
            "id": employee.id,
            "employee_code": employee.employee_code,
            "full_name": employee.full_name,
            "phone": employee.phone,
            "job_title": employee.job_title,
            "hire_date": employee.hire_date.isoformat(),
            "department": {"id": employee.department_id, "name": employee.department.name},
            "manager": {"id": manager.id, "full_name": manager.full_name} if manager else None,
        }


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_old_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Your current password is incorrect.")
        return value

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "The two passwords do not match."})
        if attrs["new_password"] == attrs["old_password"]:
            raise serializers.ValidationError(
                {"new_password": "The new password must be different from the current one."}
            )
        validate_password(attrs["new_password"], self.context["request"].user)
        return attrs


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "The two passwords do not match."})
        return attrs