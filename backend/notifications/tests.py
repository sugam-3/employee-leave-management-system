from leaves.factories import LeaveTestCase
from notifications.models import Notification
from rest_framework.test import APIClient

URL = "/api/v1/notifications/"


class NotificationApiTests(LeaveTestCase):
    def setUp(self):
        super().setUp()
        self.first = Notification.objects.create(user=self.emp.user, title="First", message="a")
        self.second = Notification.objects.create(user=self.emp.user, title="Second", message="b")
        self.others = Notification.objects.create(user=self.mgr.user, title="Manager only", message="c")

    def test_list_shows_only_my_notifications_newest_first(self):
        response = self.as_user(self.emp).get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual([n["title"] for n in response.data["results"]], ["Second", "First"])

    def test_unread_count_goes_down_when_one_is_read(self):
        employee = self.as_user(self.emp)
        self.assertEqual(employee.get(f"{URL}unread-count/").data, {"unread_count": 2})
        employee.patch(f"{URL}{self.first.pk}/read/")
        self.assertEqual(employee.get(f"{URL}unread-count/").data, {"unread_count": 1})

    def test_marking_one_as_read_works_and_can_be_repeated(self):
        employee = self.as_user(self.emp)
        for _ in range(2):
            response = employee.patch(f"{URL}{self.first.pk}/read/")
            self.assertEqual(response.status_code, 200)
            self.assertTrue(response.data["is_read"])

    def test_cannot_mark_someone_elses_notification(self):
        response = self.as_user(self.emp).patch(f"{URL}{self.others.pk}/read/")
        self.assertEqual(response.status_code, 404)
        self.others.refresh_from_db()
        self.assertFalse(self.others.is_read)

    def test_mark_all_read_only_affects_my_notifications(self):
        response = self.as_user(self.emp).post(f"{URL}mark-all-read/")
        self.assertEqual(response.data, {"updated": 2})
        self.others.refresh_from_db()
        self.assertFalse(self.others.is_read)

    def test_unread_filter(self):
        self.first.is_read = True
        self.first.save()
        response = self.as_user(self.emp).get(URL, {"is_read": "false"})
        self.assertEqual([n["title"] for n in response.data["results"]], ["Second"])

    def test_anonymous_users_are_rejected(self):
        self.assertEqual(APIClient().get(URL).status_code, 401)
        self.assertEqual(APIClient().get(f"{URL}unread-count/").status_code, 401)