from django.contrib import admin

from .models import Employee


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = ("employee_code", "full_name", "department", "manager", "job_title")
    list_filter = ("department",)
    search_fields = ("employee_code", "full_name", "user__email")
    autocomplete_fields = ()