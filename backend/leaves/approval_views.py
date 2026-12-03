from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsManagerOrHRAdmin
from config.pagination import StandardPagination

from .approval_serializers import ApprovalDetailSerializer, ApproveSerializer, RejectSerializer
from .approvals import approve_leave_application, reject_leave_application
from .filters import LeaveApplicationFilter
from .models import LeaveApplication
from .serializers import LeaveApplicationSerializer
from .views import application_queryset


def visible_scope(user):
    """Everything this person may look at in the approvals area."""
    queryset = application_queryset()
    if user.role == User.Role.HR_ADMIN:
        return queryset  # HR can see approval histories organization-wide
    return queryset.filter(employee__manager__user=user)  # a manager sees their own team


def reviewable_scope(user):
    """Only the requests this person is allowed to DECIDE (never their own)."""
    queryset = application_queryset()
    if user.role == User.Role.HR_ADMIN:
        return queryset.filter(
            employee__user__role__in=[User.Role.MANAGER, User.Role.HR_ADMIN]
        ).exclude(employee__user=user)
    return queryset.filter(employee__manager__user=user, employee__user__role=User.Role.EMPLOYEE)


class ApprovalViewSet(viewsets.GenericViewSet):
    permission_classes = [IsManagerOrHRAdmin]
    serializer_class = LeaveApplicationSerializer
    pagination_class = StandardPagination
    filterset_class = LeaveApplicationFilter
    search_fields = ["employee__full_name", "employee__employee_code"]
    ordering_fields = ["created_at", "start_date", "updated_at"]
    ordering = ["created_at"]  # oldest request first

    def get_queryset(self):
        if self.action in ("approve", "reject"):
            return reviewable_scope(self.request.user)
        return visible_scope(self.request.user)

    def _respond_with_page(self, queryset):
        page = self.paginate_queryset(queryset)
        serializer = LeaveApplicationSerializer(page, many=True, context={"request": self.request})
        return self.get_paginated_response(serializer.data)

    def _detail(self, pk):
        application = application_queryset().get(pk=pk)
        return ApprovalDetailSerializer(application, context={"request": self.request}).data

    @action(detail=False, methods=["get"])
    def pending(self, request):
        queryset = reviewable_scope(request.user).filter(status=LeaveApplication.Status.PENDING)
        return self._respond_with_page(self.filter_queryset(queryset))

    @action(detail=False, methods=["get"])
    def history(self, request):
        queryset = self.filter_queryset(
            visible_scope(request.user).exclude(status=LeaveApplication.Status.PENDING)
        )
        if "ordering" not in request.query_params:
            queryset = queryset.order_by("-updated_at")  # most recent decision first
        return self._respond_with_page(queryset)

    def retrieve(self, request, pk=None):
        application = self.get_object()
        return Response(self._detail(application.pk))

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        application = self.get_object()  # 404 if this person may not review it
        serializer = ApproveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        approve_leave_application(application.pk, request.user, serializer.validated_data["remarks"].strip())
        return Response(self._detail(application.pk))

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        application = self.get_object()
        serializer = RejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reject_leave_application(application.pk, request.user, serializer.validated_data["remarks"].strip())
        return Response(self._detail(application.pk))