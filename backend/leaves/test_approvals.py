from datetime import date
from decimal import Decimal

from leaves.factories import APPLICATIONS_URL, HR, LeaveTestCase, make_application, make_person
from leaves.models import ApprovalLog, LeaveApplication, LeaveBalance
from notifications.models import Notification

APPROVALS = "/api/v1/approvals/"
Status = LeaveApplication.Status
MON, WED = date(2027, 3, 1), date(2027, 3, 3)  # three working days


def ids(response):
    return {item["id"] for item in response.data["results"]}


class ApprovalTestCase(LeaveTestCase):
    def setUp(self):
        super().setUp()
        self.hr2 = make_person("hr2@example.com", HR, "EMP099", "Second HR", self.it)
        LeaveBalance.objects.create(employee=self.hr, leave_type=self.annual, year=self.YEAR, allocated_days=18)
        LeaveBalance.objects.create(employee=self.hr2, leave_type=self.annual, year=self.YEAR, allocated_days=18)
        # One pending request for each kind of applicant
        self.emp_app = make_application(self.emp, self.annual, MON, WED)  # reviewed by mgr
        self.emp2_app = make_application(self.emp2, self.annual, MON, WED)  # reviewed by mgr2
        self.mgr_app = make_application(self.mgr, self.annual, MON, WED)  # reviewed by HR
        self.hr_app = make_application(self.hr, self.annual, MON, WED)  # reviewed by another HR

    def approve(self, person, application, remarks=""):
        return self.as_user(person).post(f"{APPROVALS}{application.pk}/approve/", {"remarks": remarks}, format="json")

    def reject(self, person, application, remarks="Not possible this week"):
        return self.as_user(person).post(f"{APPROVALS}{application.pk}/reject/", {"remarks": remarks}, format="json")

    def used(self, balance):
        balance.refresh_from_db()
        return balance.used_days


class ApprovalScopeTests(ApprovalTestCase):
    def test_manager_sees_pending_requests_of_their_direct_reports_only(self):
        response = self.as_user(self.mgr).get(f"{APPROVALS}pending/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(ids(response), {self.emp_app.pk})

    def test_hr_sees_pending_requests_of_managers_and_other_hr_admins(self):
        hr2_app = make_application(self.hr2, self.annual, date(2027, 4, 5), date(2027, 4, 7))
        response = self.as_user(self.hr).get(f"{APPROVALS}pending/")
        self.assertEqual(ids(response), {self.mgr_app.pk, hr2_app.pk})  # not employees, not their own

    def test_employees_cannot_use_the_approvals_api(self):
        employee = self.as_user(self.emp)
        self.assertEqual(employee.get(f"{APPROVALS}pending/").status_code, 403)
        self.assertEqual(employee.get(f"{APPROVALS}history/").status_code, 403)
        self.assertEqual(self.approve(self.emp, self.emp_app).status_code, 403)

    def test_manager_cannot_approve_another_managers_employee(self):
        self.assertEqual(self.approve(self.mgr, self.emp2_app).status_code, 404)
        self.assertEqual(self.as_user(self.mgr).get(f"{APPROVALS}{self.emp2_app.pk}/").status_code, 404)

    def test_manager_cannot_approve_their_own_request(self):
        self.assertEqual(self.approve(self.mgr, self.mgr_app).status_code, 404)
        self.mgr_app.refresh_from_db()
        self.assertEqual(self.mgr_app.status, Status.PENDING)

    def test_hr_cannot_approve_an_employees_request(self):
        self.assertEqual(self.approve(self.hr, self.emp_app).status_code, 404)

    def test_hr_cannot_approve_their_own_request(self):
        self.assertEqual(self.approve(self.hr, self.hr_app).status_code, 404)
        self.hr_app.refresh_from_db()
        self.assertEqual(self.hr_app.status, Status.PENDING)  # never auto-approved

    def test_hr_can_approve_a_managers_request(self):
        response = self.approve(self.hr, self.mgr_app)
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["status"], "APPROVED")
        self.assertEqual(self.used(LeaveBalance.objects.get(employee=self.mgr, leave_type=self.annual)), Decimal("3.00"))

    def test_another_hr_can_approve_an_hr_request(self):
        response = self.approve(self.hr2, self.hr_app)
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.used(LeaveBalance.objects.get(employee=self.hr, leave_type=self.annual)), Decimal("3.00"))

    def test_detail_shows_the_balance_and_whether_you_may_decide(self):
        as_manager = self.as_user(self.mgr).get(f"{APPROVALS}{self.emp_app.pk}/")
        self.assertEqual(as_manager.status_code, 200)
        self.assertTrue(as_manager.data["can_review"])
        self.assertEqual(as_manager.data["balance"]["remaining_days"], "18.00")
        self.assertEqual(as_manager.data["balance"]["pending_days"], "3.00")
        self.assertEqual(as_manager.data["balance"]["remaining_after_approval"], "15.00")

        as_hr = self.as_user(self.hr).get(f"{APPROVALS}{self.emp_app.pk}/")  # HR can look, but not decide
        self.assertEqual(as_hr.status_code, 200)
        self.assertFalse(as_hr.data["can_review"])


class ApproveTests(ApprovalTestCase):
    def test_manager_approves_deducts_the_balance_and_records_everything(self):
        response = self.approve(self.mgr, self.emp_app, "Enjoy the trip")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["status"], "APPROVED")
        self.assertEqual(response.data["reviewed_by"], "Mira Manager")
        self.assertEqual(response.data["reviewer_comment"], "Enjoy the trip")
        self.assertFalse(response.data["can_review"])

        self.emp_app.refresh_from_db()
        self.assertEqual(self.emp_app.reviewed_by, self.mgr.user)
        self.assertIsNotNone(self.emp_app.reviewed_at)
        self.assertEqual(self.used(self.bal_emp_annual), Decimal("3.00"))
        log = ApprovalLog.objects.get(leave_application=self.emp_app, action="APPROVED")
        self.assertEqual((log.action_by, log.remarks), (self.mgr.user, "Enjoy the trip"))
        self.assertEqual(Notification.objects.filter(user=self.emp.user, title="Leave application approved").count(), 1)

    def test_approving_twice_deducts_only_once(self):
        self.assertEqual(self.approve(self.mgr, self.emp_app).status_code, 200)
        second = self.approve(self.mgr, self.emp_app)
        self.assertEqual(second.status_code, 400)
        self.assertIn("already been approved", str(second.data["detail"]))
        self.assertEqual(self.used(self.bal_emp_annual), Decimal("3.00"))
        self.assertEqual(ApprovalLog.objects.filter(leave_application=self.emp_app, action="APPROVED").count(), 1)

    def test_unpaid_leave_needs_no_balance_but_the_days_are_tracked(self):
        unpaid_app = make_application(self.emp, self.unpaid, date(2027, 4, 5), date(2027, 4, 7))
        self.assertEqual(self.approve(self.mgr, unpaid_app).status_code, 200)
        row = LeaveBalance.objects.get(employee=self.emp, leave_type=self.unpaid, year=2027)
        self.assertEqual((row.allocated_days, row.used_days), (Decimal("0.00"), Decimal("3.00")))

    def test_not_enough_remaining_balance_blocks_approval(self):
        self.bal_emp_annual.allocated_days = Decimal("2")  # HR lowered it after the request was made
        self.bal_emp_annual.save()
        response = self.approve(self.mgr, self.emp_app)
        self.assertEqual(response.status_code, 400)
        self.assertIn("only has 2 day(s)", str(response.data["detail"]))
        self.emp_app.refresh_from_db()
        self.assertEqual(self.emp_app.status, Status.PENDING)
        self.assertEqual(self.used(self.bal_emp_annual), Decimal("0.00"))

    def test_a_missing_balance_blocks_approval_of_paid_leave(self):
        self.bal_emp_annual.delete()
        response = self.approve(self.mgr, self.emp_app)
        self.assertEqual(response.status_code, 400)
        self.assertIn("balance", str(response.data["detail"]))

    def test_an_inactive_employees_request_cannot_be_approved(self):
        self.emp.user.is_active = False
        self.emp.user.save()
        response = self.approve(self.mgr, self.emp_app)
        self.assertEqual(response.status_code, 400)
        self.assertIn("inactive", str(response.data["detail"]))

    def test_a_cancelled_application_cannot_be_approved(self):
        LeaveApplication.objects.filter(pk=self.emp_app.pk).update(status=Status.CANCELLED)
        response = self.approve(self.mgr, self.emp_app)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.used(self.bal_emp_annual), Decimal("0.00"))


class RejectTests(ApprovalTestCase):
    def test_a_reason_is_required(self):
        for blank in ("", "   "):
            response = self.reject(self.mgr, self.emp_app, remarks=blank)
            self.assertEqual(response.status_code, 400)
            self.assertIn("remarks", response.data)

    def test_rejection_saves_the_reason_logs_and_notifies_without_touching_the_balance(self):
        response = self.reject(self.mgr, self.emp_app, "Team deadline")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["status"], "REJECTED")
        self.assertEqual(response.data["reviewer_comment"], "Team deadline")
        self.assertEqual(self.used(self.bal_emp_annual), Decimal("0.00"))
        log = ApprovalLog.objects.get(leave_application=self.emp_app, action="REJECTED")
        self.assertEqual((log.action_by, log.remarks), (self.mgr.user, "Team deadline"))
        self.assertEqual(Notification.objects.filter(user=self.emp.user, title="Leave application rejected").count(), 1)

    def test_a_decided_application_cannot_be_rejected(self):
        self.approve(self.mgr, self.emp_app)
        response = self.reject(self.mgr, self.emp_app)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.used(self.bal_emp_annual), Decimal("3.00"))  # still deducted, not reversed


class HistoryTests(ApprovalTestCase):
    def test_manager_history_lists_the_decided_requests_of_their_team(self):
        LeaveApplication.objects.filter(pk=self.emp_app.pk).update(status=Status.APPROVED)
        rejected = make_application(self.emp, self.annual, date(2027, 4, 5), date(2027, 4, 7), status=Status.REJECTED)
        LeaveApplication.objects.filter(pk=self.emp2_app.pk).update(status=Status.CANCELLED)  # another team
        response = self.as_user(self.mgr).get(f"{APPROVALS}history/")
        self.assertEqual(ids(response), {self.emp_app.pk, rejected.pk})

    def test_hr_history_covers_the_whole_organization(self):
        LeaveApplication.objects.filter(pk=self.emp_app.pk).update(status=Status.APPROVED)
        LeaveApplication.objects.filter(pk=self.emp2_app.pk).update(status=Status.REJECTED)
        LeaveApplication.objects.filter(pk=self.mgr_app.pk).update(status=Status.CANCELLED)
        response = self.as_user(self.hr).get(f"{APPROVALS}history/")
        self.assertEqual(ids(response), {self.emp_app.pk, self.emp2_app.pk, self.mgr_app.pk})  # hr_app is pending

    def test_history_can_be_filtered(self):
        LeaveApplication.objects.filter(pk=self.emp_app.pk).update(status=Status.APPROVED)
        rejected = make_application(self.emp, self.annual, date(2027, 4, 5), date(2027, 4, 7), status=Status.REJECTED)
        manager = self.as_user(self.mgr)
        self.assertEqual(ids(manager.get(f"{APPROVALS}history/", {"status": "APPROVED"})), {self.emp_app.pk})
        self.assertEqual(ids(manager.get(f"{APPROVALS}history/", {"status": "REJECTED"})), {rejected.pk})
        self.assertEqual(ids(manager.get(f"{APPROVALS}history/", {"from_date": "2027-04-01"})), {rejected.pk})


class WorkflowTests(ApprovalTestCase):
    def test_submit_approve_then_hr_cancels_and_everything_balances_out(self):
        created = self.apply(self.emp, start_date="2027-05-03", end_date="2027-05-05")  # Mon-Wed
        self.assertEqual(created.status_code, 201, created.data)
        new_id = created.data["id"]

        manager = self.as_user(self.mgr)
        self.assertIn(new_id, ids(manager.get(f"{APPROVALS}pending/")))
        self.assertEqual(manager.post(f"{APPROVALS}{new_id}/approve/", {}, format="json").status_code, 200)
        self.assertEqual(self.used(self.bal_emp_annual), Decimal("3.00"))

        balances = self.as_user(self.emp).get("/api/v1/leave-balances/my/", {"year": 2027})
        annual = {row["leave_type"]["name"]: row for row in balances.data}["Annual Leave"]
        self.assertEqual(annual["remaining_days"], "15.00")

        cancelled = self.as_user(self.hr).patch(f"{APPLICATIONS_URL}{new_id}/cancel/", {"remarks": "Deadline"}, format="json")
        self.assertEqual(cancelled.status_code, 200, cancelled.data)
        self.assertEqual(self.used(self.bal_emp_annual), Decimal("0.00"))
        again = self.apply(self.emp, start_date="2027-05-03", end_date="2027-05-05")
        self.assertEqual(again.status_code, 201)  # the dates are free again

    def test_the_employee_sees_the_decision_and_the_reason(self):
        self.reject(self.mgr, self.emp_app, "Not this week")
        response = self.as_user(self.emp).get(f"{APPLICATIONS_URL}{self.emp_app.pk}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "REJECTED")
        self.assertEqual(response.data["reviewed_by"], "Mira Manager")
        self.assertEqual(response.data["reviewer_comment"], "Not this week")
        self.assertEqual([entry["action"] for entry in response.data["history"]], ["REJECTED"])