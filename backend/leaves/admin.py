from django.contrib import admin

from .models import (
    ApprovalLog,
    Holiday,
    LeaveApplication,
    LeaveBalance,
    LeaveType,
    OrganizationSettings,
)


@admin.register(LeaveType)
class LeaveTypeAdmin(admin.ModelAdmin):
    list_display = ("name", "annual_allowance", "is_paid", "requires_attachment", "is_active")
    list_filter = ("is_paid", "is_active")


@admin.register(LeaveBalance)
class LeaveBalanceAdmin(admin.ModelAdmin):
    list_display = ("employee", "leave_type", "year", "allocated_days", "used_days")
    list_filter = ("year", "leave_type")
    search_fields = ("employee__full_name", "employee__employee_code")


@admin.register(LeaveApplication)
class LeaveApplicationAdmin(admin.ModelAdmin):
    list_display = ("employee", "leave_type", "start_date", "end_date", "total_days", "status")
    list_filter = ("status", "leave_type")
    search_fields = ("employee__full_name", "employee__employee_code")


@admin.register(ApprovalLog)
class ApprovalLogAdmin(admin.ModelAdmin):
    list_display = ("leave_application", "action", "action_by", "created_at")
    list_filter = ("action",)


@admin.register(Holiday)
class HolidayAdmin(admin.ModelAdmin):
    list_display = ("name", "date")


@admin.register(OrganizationSettings)
class OrganizationSettingsAdmin(admin.ModelAdmin):
    list_display = ("__str__", "working_days", "updated_at")