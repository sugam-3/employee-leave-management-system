from accounts.models import User

from .models import Notification


def notify(user, title, message):
    return Notification.objects.create(user=user, title=title, message=message)


def notify_users(users, title, message):
    Notification.objects.bulk_create(
        [Notification(user=user, title=title, message=message) for user in users]
    )


def notify_hr_admins(title, message):
    """Send the same notification to every active HR administrator."""
    notify_users(User.objects.filter(role=User.Role.HR_ADMIN, is_active=True), title, message)