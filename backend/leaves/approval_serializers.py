from rest_framework import serializers

from .approvals import balance_summary, can_review
from .serializers import LeaveApplicationSerializer


class ApprovalDetailSerializer(LeaveApplicationSerializer):
    """The application plus what a reviewer needs: the employee's balance and whether they may decide it."""

    balance = serializers.SerializerMethodField()
    can_review = serializers.SerializerMethodField()

    class Meta(LeaveApplicationSerializer.Meta):
        fields = LeaveApplicationSerializer.Meta.fields + ("balance", "can_review")

    def get_balance(self, application):
        return balance_summary(application)

    def get_can_review(self, application):
        request = self.context.get("request")
        return bool(request and can_review(request.user, application))


class ApproveSerializer(serializers.Serializer):
    remarks = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class RejectSerializer(serializers.Serializer):
    remarks = serializers.CharField(
        max_length=500,
        error_messages={
            "required": "Please give a reason for rejecting this request.",
            "blank": "Please give a reason for rejecting this request.",
        },
    )