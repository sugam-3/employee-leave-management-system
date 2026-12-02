from datetime import date
from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from leaves.factories import APPLICATIONS_URL as URL
from leaves.factories import HR, EMP, LeaveTestCase, make_application, make_person
from leaves.models import ApprovalLog, Holiday, LeaveApplication, LeaveBalance, LeaveType, OrganizationSettings
from leaves.services import calculate_leave_days
from notifications.models import Notification

Status = LeaveApplication.Status
PDF_BYTES = b"%PDF-1.4 medical note"


def ids(response):
    return {item["id"] for item in response.data["results"]}


class CalculationTests(LeaveTestCase):
    def test_weekly_days_off_are_not_counted(self):
        # The example from the project brief: Sunday 6 Dec to Tuesday 8 Dec 2026
        total, info = calculate_leave_days(date(2026, 12, 6), date(2026, 12, 8))
        self.assertEqual(total, Decimal("2"))
        self.assertEqual(info["weekly_off_days"], 1)

    def test_public_holidays_are_not_counted(self):
        Holiday.objects.create(name="Test holiday", date=date(2027, 3, 2))
        total, info = calculate_leave_days(date(2027, 3, 1), date(2027, 3, 3))
        self.assertEqual(total, Decimal("2"))
        self.assertEqual(info["holiday_days"], 1)

    def test_a_holiday_on_a_weekend_is_not_counted_twice(self):
        Holiday.objects.create(name="Saturday holiday", date=date(2027, 3, 6))
        total, info = calculate_leave_days(date(2027, 3, 5), date(2027, 3, 8))  # Fri-Mon
        self.assertEqual(total, Decimal("2"))
        self.assertEqual((info["weekly_off_days"], info["holiday_days"]), (2, 0))

    def test_working_days_are_configurable(self):
        row = OrganizationSettings.load()
        row.working_days = [6, 0, 1, 2, 3]  # Sunday to Thursday
        row.save()
        total, _ = calculate_leave_days(date(2026, 12, 6), date(2026, 12, 8))
        self.assertEqual(total, Decimal("3"))

    def test_a_range_without_working_days_counts_zero(self):
        total, _ = calculate_leave_days(date(2027, 3, 6), date(2027, 3, 7))
        self.assertEqual(total, Decimal("0"))


class SubmitTests(LeaveTestCase):
    def test_employee_can_submit_and_the_backend_does_the_math(self):
        response = self.apply(total_days=99)  # a client-supplied value must be ignored
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["status"], "PENDING")
        self.assertEqual(response.data["total_days"], "3.00")
        self.assertIsNone(response.data["reviewed_by"])
        self.assertTrue(response.data["can_cancel"])
        self.bal_emp_annual.refresh_from_db()
        self.assertEqual(self.bal_emp_annual.used_days, Decimal("0.00"))  # nothing is deducted before approval

    def test_submission_writes_history_and_notifications(self):
        response = self.apply()
        application = LeaveApplication.objects.get(pk=response.data["id"])
        self.assertEqual(ApprovalLog.objects.get(leave_application=application).action, "SUBMITTED")
        self.assertEqual(response.data["history"][0]["action"], "SUBMITTED")
        self.assertEqual(Notification.objects.filter(user=self.emp.user, title="Leave application submitted").count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.mgr.user, title="New leave request").count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.hr.user, title="New leave request").count(), 0)

    def test_end_date_before_start_date_is_rejected(self):
        response = self.apply(start_date="2027-03-03", end_date="2027-03-01")
        self.assertEqual(response.status_code, 400)
        self.assertIn("end_date", response.data)

    def test_leave_cannot_span_two_calendar_years(self):
        response = self.apply(start_date="2027-12-30", end_date="2028-01-04")
        self.assertEqual(response.status_code, 400)
        self.assertIn("two calendar years", str(response.data["end_date"]))

    def test_dates_without_working_days_are_rejected(self):
        response = self.apply(start_date="2027-03-06", end_date="2027-03-07")  # Saturday and Sunday
        self.assertEqual(response.status_code, 400)
        self.assertIn("start_date", response.data)

    def test_overlap_with_a_pending_request_is_rejected(self):
        self.assertEqual(self.apply().status_code, 201)
        response = self.apply(start_date="2027-03-03", end_date="2027-03-05")
        self.assertEqual(response.status_code, 400)
        self.assertIn("overlaps", str(response.data["start_date"]))

    def test_overlap_with_an_approved_request_is_rejected(self):
        make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)
        response = self.apply(start_date="2027-03-02", end_date="2027-03-04")
        self.assertEqual(response.status_code, 400)
        self.assertIn("start_date", response.data)

    def test_cancelled_and_rejected_requests_do_not_block_new_ones(self):
        make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.CANCELLED)
        make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.REJECTED)
        self.assertEqual(self.apply().status_code, 201)

    def test_insufficient_balance_is_rejected(self):
        response = self.apply(start_date="2027-03-01", end_date="2027-03-31")  # 23 working days, 18 allocated
        self.assertEqual(response.status_code, 400)
        self.assertIn("Not enough Annual Leave balance", str(response.data["leave_type"]))

    def test_pending_requests_reduce_what_is_available(self):
        self.assertEqual(self.apply(start_date="2027-03-01", end_date="2027-03-12").status_code, 201)  # 10 days
        too_much = self.apply(start_date="2027-03-15", end_date="2027-03-26")  # 10 more, only 8 left
        self.assertEqual(too_much.status_code, 400)
        self.assertEqual(self.apply(start_date="2027-03-15", end_date="2027-03-19").status_code, 201)  # 5 days fit

    def test_paid_leave_without_a_balance_is_rejected(self):
        casual = LeaveType.objects.create(name="Casual Leave", annual_allowance=7)
        response = self.apply(leave_type=casual.pk)
        self.assertEqual(response.status_code, 400)
        self.assertIn("No Casual Leave balance", str(response.data["leave_type"]))

    def test_unpaid_leave_needs_no_balance(self):
        self.assertEqual(self.apply(leave_type=self.unpaid.pk).status_code, 201)

    def test_a_required_document_must_be_attached(self):
        response = self.apply(leave_type=self.sick.pk)
        self.assertEqual(response.status_code, 400)
        self.assertIn("attachment", response.data)

    def test_a_valid_document_is_accepted_and_stored_under_a_random_name(self):
        pdf = SimpleUploadedFile("my-note.pdf", PDF_BYTES, content_type="application/pdf")
        response = self.apply(fmt="multipart", leave_type=self.sick.pk, attachment=pdf)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(response.data["has_attachment"])
        self.assertNotIn("attachment", response.data)  # no direct file URL is exposed
        stored = LeaveApplication.objects.get(pk=response.data["id"]).attachment.name
        self.assertNotIn("my-note", stored)
        self.assertTrue(stored.endswith(".pdf"))

    def test_unsafe_documents_are_rejected(self):
        bad_files = [
            SimpleUploadedFile("virus.exe", b"MZ-not-allowed", content_type="application/octet-stream"),
            SimpleUploadedFile("fake.pdf", b"\x89PNG\r\n\x1a\n-pretending", content_type="application/pdf"),
            SimpleUploadedFile("huge.pdf", b"%PDF-" + b"0" * (5 * 1024 * 1024), content_type="application/pdf"),
        ]
        for bad in bad_files:
            response = self.apply(fmt="multipart", leave_type=self.sick.pk, attachment=bad)
            self.assertEqual(response.status_code, 400, bad.name)
            self.assertIn("attachment", response.data)

    def test_inactive_leave_type_is_rejected(self):
        self.annual.is_active = False
        self.annual.save()
        response = self.apply()
        self.assertEqual(response.status_code, 400)
        self.assertIn("leave_type", response.data)

    def test_employee_without_a_manager_cannot_apply(self):
        lone = make_person("lone@example.com", EMP, "EMP090", "Lone Wolf", self.it)
        response = self.apply(lone)
        self.assertEqual(response.status_code, 400)
        self.assertIn("no reporting manager", str(response.data["detail"]))

    def test_leave_cannot_start_before_the_hire_date(self):
        self.emp.hire_date = date(2027, 3, 2)
        self.emp.save()
        response = self.apply()
        self.assertEqual(response.status_code, 400)
        self.assertIn("start_date", response.data)

    def test_manager_requests_go_to_hr(self):
        response = self.apply(self.mgr)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Notification.objects.filter(user=self.hr.user, title="New leave request").count(), 1)

    def test_hr_request_without_another_hr_stays_pending_and_is_never_auto_approved(self):
        LeaveBalance.objects.create(employee=self.hr, leave_type=self.annual, year=self.YEAR, allocated_days=18)
        response = self.apply(self.hr)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["status"], "PENDING")
        self.assertEqual(Notification.objects.filter(title="New leave request").count(), 0)

    def test_preview_returns_days_and_balance_without_saving(self):
        payload = {"leave_type": self.annual.pk, "start_date": "2027-03-01", "end_date": "2027-03-03"}
        response = self.as_user(self.emp).post(f"{URL}preview/", payload, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["total_days"], "3.00")
        self.assertEqual(response.data["balance"]["remaining_days"], "18.00")
        self.assertEqual(response.data["balance"]["available_after_request"], "15.00")
        self.assertEqual(LeaveApplication.objects.count(), 0)

    def test_preview_reports_the_same_problems_as_a_real_submission(self):
        make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3))
        payload = {"leave_type": self.annual.pk, "start_date": "2027-03-02", "end_date": "2027-03-04"}
        response = self.as_user(self.emp).post(f"{URL}preview/", payload, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("start_date", response.data)


class AccessTests(LeaveTestCase):
    def setUp(self):
        super().setUp()
        self.emp_app = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3))
        self.emp2_app = make_application(self.emp2, self.annual, date(2027, 3, 1), date(2027, 3, 3))
        self.mgr_app = make_application(self.mgr, self.annual, date(2027, 4, 5), date(2027, 4, 7))

    def test_employee_only_sees_their_own_applications(self):
        client = self.as_user(self.emp)
        self.assertEqual(ids(client.get(URL)), {self.emp_app.pk})
        self.assertEqual(client.get(f"{URL}{self.emp2_app.pk}/").status_code, 404)

    def test_manager_sees_their_team_and_themselves_but_not_other_teams(self):
        client = self.as_user(self.mgr)
        self.assertEqual(ids(client.get(URL)), {self.emp_app.pk, self.mgr_app.pk})
        self.assertEqual(client.get(f"{URL}{self.emp2_app.pk}/").status_code, 404)

    def test_hr_sees_everything(self):
        self.assertEqual(self.as_user(self.hr).get(URL).data["count"], 3)

    def test_filters_by_status_and_dates(self):
        LeaveApplication.objects.filter(pk=self.emp_app.pk).update(status=Status.APPROVED)
        hr = self.as_user(self.hr)
        self.assertEqual(ids(hr.get(URL, {"status": "APPROVED"})), {self.emp_app.pk})
        self.assertEqual(ids(hr.get(URL, {"from_date": "2027-04-01"})), {self.mgr_app.pk})
        self.assertEqual(ids(hr.get(URL, {"to_date": "2027-03-31"})), {self.emp_app.pk, self.emp2_app.pk})

    def test_my_endpoint_only_returns_own_applications_even_for_hr(self):
        make_application(self.hr, self.annual, date(2027, 5, 3), date(2027, 5, 4))
        response = self.as_user(self.hr).get(f"{URL}my/")
        self.assertEqual(response.data["count"], 1)

    def test_detail_includes_the_history(self):
        ApprovalLog.objects.create(
            leave_application=self.emp_app, action_by=self.emp.user, action=ApprovalLog.Action.SUBMITTED
        )
        response = self.as_user(self.mgr).get(f"{URL}{self.emp_app.pk}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([entry["action"] for entry in response.data["history"]], ["SUBMITTED"])


class CancelTests(LeaveTestCase):
    def cancel_url(self, application):
        return f"{URL}{application.pk}/cancel/"

    def test_owner_can_cancel_a_pending_application_and_reuse_the_dates(self):
        application = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3))
        response = self.as_user(self.emp).patch(self.cancel_url(application), {"remarks": "Plans changed"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["status"], "CANCELLED")
        self.assertTrue(ApprovalLog.objects.filter(leave_application=application, action="CANCELLED").exists())
        self.assertEqual(Notification.objects.filter(user=self.emp.user, title="Leave application cancelled").count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.mgr.user, title="Leave request cancelled").count(), 1)
        self.assertEqual(self.apply().status_code, 201)  # the cancelled dates are free again

    def test_other_employees_cannot_even_see_the_application(self):
        application = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3))
        response = self.as_user(self.emp2).patch(self.cancel_url(application), {}, format="json")
        self.assertEqual(response.status_code, 404)

    def test_a_manager_cannot_cancel_a_team_members_request(self):
        application = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3))
        response = self.as_user(self.mgr).patch(self.cancel_url(application), {}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_owner_cannot_cancel_approved_leave(self):
        application = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED, deduct=True)
        response = self.as_user(self.emp).patch(self.cancel_url(application), {}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.data["detail"] == [])

    def test_hr_cancels_approved_leave_and_the_balance_is_restored_exactly_once(self):
        application = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED, deduct=True)
        self.bal_emp_annual.refresh_from_db()
        self.assertEqual(self.bal_emp_annual.used_days, Decimal("3.00"))

        hr = self.as_user(self.hr)
        first = hr.patch(self.cancel_url(application), {"remarks": "Project deadline"}, format="json")
        self.assertEqual(first.status_code, 200, first.data)
        self.assertEqual(first.data["status"], "CANCELLED")
        self.bal_emp_annual.refresh_from_db()
        self.assertEqual(self.bal_emp_annual.used_days, Decimal("0.00"))

        second = hr.patch(self.cancel_url(application), {}, format="json")  # a repeated request does nothing
        self.assertEqual(second.status_code, 400)
        self.bal_emp_annual.refresh_from_db()
        self.assertEqual(self.bal_emp_annual.used_days, Decimal("0.00"))
        self.assertEqual(Notification.objects.filter(user=self.emp.user, title="Leave application cancelled").count(), 1)

    def test_rejected_and_cancelled_applications_cannot_be_cancelled(self):
        for status in (Status.REJECTED, Status.CANCELLED):
            application = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=status)
            response = self.as_user(self.hr).patch(self.cancel_url(application), {}, format="json")
            self.assertEqual(response.status_code, 400, status)

    def test_hr_cannot_cancel_their_own_approved_leave(self):
        application = make_application(self.hr, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)
        self.assertEqual(self.as_user(self.hr).patch(self.cancel_url(application), {}, format="json").status_code, 400)
        second_hr = make_person("hr2@example.com", HR, "EMP099", "Second HR", self.it)
        self.assertEqual(self.as_user(second_hr).patch(self.cancel_url(application), {}, format="json").status_code, 200)


class AttachmentTests(LeaveTestCase):
    def test_only_people_who_may_see_the_application_can_download_the_document(self):
        pdf = SimpleUploadedFile("note.pdf", PDF_BYTES, content_type="application/pdf")
        created = self.apply(
            fmt="multipart", leave_type=self.sick.pk,
            start_date="2027-03-01", end_date="2027-03-02", attachment=pdf,
        )
        self.assertEqual(created.status_code, 201, created.data)
        url = f"{URL}{created.data['id']}/attachment/"

        for person in (self.emp, self.mgr, self.hr):  # owner, their manager, HR
            response = self.as_user(person).get(url)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(b"".join(response.streaming_content), PDF_BYTES)
            self.assertTrue(response["Content-Disposition"].startswith("attachment"))
        self.assertEqual(self.as_user(self.emp2).get(url).status_code, 404)
        self.assertEqual(APIClient().get(url).status_code, 401)

    def test_uploaded_files_are_not_served_from_a_public_media_url(self):
        self.assertEqual(APIClient().get("/media/leave_attachments/anything.pdf").status_code, 404)