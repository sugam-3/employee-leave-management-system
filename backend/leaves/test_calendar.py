from datetime import date

from leaves.factories import LeaveTestCase, make_application
from leaves.models import Holiday, LeaveApplication

CALENDAR = "/api/v1/calendar/"
HOLIDAYS = "/api/v1/holidays/"
PREVIEW = "/api/v1/leave-applications/preview/"
Status = LeaveApplication.Status
MARCH = {"year": 2027, "month": 3}  # 1 March 2027 is a Monday


def event_ids(response):
    return {event["id"] for event in response.data["events"]}


class HolidayTests(LeaveTestCase):
    def test_everyone_can_read_holidays_and_filter_by_year(self):
        Holiday.objects.create(name="New Year", date=date(2027, 1, 1))
        Holiday.objects.create(name="Next Year", date=date(2028, 1, 1))
        response = self.as_user(self.emp).get(HOLIDAYS, {"year": 2027})
        self.assertEqual(response.status_code, 200)
        self.assertEqual([h["name"] for h in response.data["results"]], ["New Year"])

    def test_only_hr_can_change_holidays(self):
        holiday = Holiday.objects.create(name="New Year", date=date(2027, 1, 1))
        for person in (self.emp, self.mgr):
            client = self.as_user(person)
            self.assertEqual(client.post(HOLIDAYS, {"name": "X", "date": "2027-02-02"}, format="json").status_code, 403)
            self.assertEqual(client.patch(f"{HOLIDAYS}{holiday.pk}/", {"name": "Y"}, format="json").status_code, 403)
            self.assertEqual(client.delete(f"{HOLIDAYS}{holiday.pk}/").status_code, 403)

    def test_hr_manages_holidays_and_they_change_new_calculations(self):
        hr = self.as_user(self.hr)
        created = hr.post(HOLIDAYS, {"name": "Founders Day", "date": "2027-03-02", "description": "Company holiday"}, format="json")
        self.assertEqual(created.status_code, 201, created.data)
        duplicate = hr.post(HOLIDAYS, {"name": "Again", "date": "2027-03-02"}, format="json")
        self.assertEqual(duplicate.status_code, 400)
        self.assertIn("date", duplicate.data)

        payload = {"leave_type": self.annual.pk, "start_date": "2027-03-01", "end_date": "2027-03-03"}
        preview = self.as_user(self.emp).post(PREVIEW, payload, format="json")
        self.assertEqual(preview.data["total_days"], "2.00")  # Tuesday is now a holiday

        holiday_id = created.data["id"]
        self.assertEqual(hr.patch(f"{HOLIDAYS}{holiday_id}/", {"name": "Founders' Day"}, format="json").status_code, 200)
        self.assertEqual(hr.delete(f"{HOLIDAYS}{holiday_id}/").status_code, 204)
        self.assertEqual(Holiday.objects.count(), 0)


class CalendarTests(LeaveTestCase):
    def test_my_calendar_shows_approved_and_pending_but_not_cancelled_rejected_or_others(self):
        approved = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)
        pending = make_application(self.emp, self.annual, date(2027, 3, 8), date(2027, 3, 9))
        make_application(self.emp, self.annual, date(2027, 3, 15), date(2027, 3, 16), status=Status.CANCELLED)
        make_application(self.emp, self.annual, date(2027, 3, 22), date(2027, 3, 23), status=Status.REJECTED)
        make_application(self.emp2, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)

        response = self.as_user(self.emp).get(f"{CALENDAR}my/", MARCH)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(event_ids(response), {approved.pk, pending.pk})
        first = response.data["events"][0]
        self.assertEqual(first["employee"]["full_name"], "Eli Employee")
        self.assertEqual(first["leave_type"]["name"], "Annual Leave")
        self.assertEqual(first["status"], "APPROVED")

    def test_the_response_includes_holidays_and_weekly_days_off(self):
        Holiday.objects.create(name="Founders Day", date=date(2027, 3, 2))
        Holiday.objects.create(name="Other month", date=date(2027, 4, 1))
        response = self.as_user(self.emp).get(f"{CALENDAR}my/", MARCH)
        self.assertEqual((response.data["year"], response.data["month"]), (2027, 3))
        self.assertEqual(response.data["weekly_off_days"], [5, 6])  # Saturday and Sunday
        self.assertEqual([h["name"] for h in response.data["holidays"]], ["Founders Day"])

    def test_leave_that_spans_two_months_shows_in_both(self):
        spanning = make_application(self.emp, self.annual, date(2027, 2, 25), date(2027, 3, 2), status=Status.APPROVED)
        client = self.as_user(self.emp)
        self.assertIn(spanning.pk, event_ids(client.get(f"{CALENDAR}my/", {"year": 2027, "month": 2})))
        self.assertIn(spanning.pk, event_ids(client.get(f"{CALENDAR}my/", MARCH)))
        self.assertNotIn(spanning.pk, event_ids(client.get(f"{CALENDAR}my/", {"year": 2027, "month": 4})))

    def test_team_calendar_shows_direct_reports_and_own_approved_leave_only(self):
        report = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)
        own = make_application(self.mgr, self.annual, date(2027, 3, 8), date(2027, 3, 9), status=Status.APPROVED)
        make_application(self.emp, self.annual, date(2027, 3, 15), date(2027, 3, 16))  # pending: hidden
        make_application(self.emp2, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)  # other team
        response = self.as_user(self.mgr).get(f"{CALENDAR}team/", MARCH)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(event_ids(response), {report.pk, own.pk})

    def test_organization_calendar_shows_everyones_approved_leave_to_hr(self):
        apps = [
            make_application(person, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)
            for person in (self.emp, self.emp2, self.mgr)
        ]
        make_application(self.emp, self.annual, date(2027, 3, 15), date(2027, 3, 16))  # pending: hidden
        response = self.as_user(self.hr).get(f"{CALENDAR}organization/", MARCH)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(event_ids(response), {app.pk for app in apps})

    def test_organization_calendar_filters_by_department_and_leave_type(self):
        annual = make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)
        sick = make_application(self.emp, self.sick, date(2027, 3, 15), date(2027, 3, 16), status=Status.APPROVED)
        finance = make_application(self.emp2, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)
        hr = self.as_user(self.hr)
        by_type = hr.get(f"{CALENDAR}organization/", {**MARCH, "leave_type": self.sick.pk})
        self.assertEqual(event_ids(by_type), {sick.pk})
        by_department = hr.get(f"{CALENDAR}organization/", {**MARCH, "department": self.finance.pk})
        self.assertEqual(event_ids(by_department), {finance.pk})
        self.assertIn(annual.pk, event_ids(hr.get(f"{CALENDAR}organization/", MARCH)))

    def test_leave_reasons_are_never_exposed_on_any_calendar(self):
        make_application(self.emp, self.annual, date(2027, 3, 1), date(2027, 3, 3), status=Status.APPROVED)
        for person, name in ((self.emp, "my"), (self.mgr, "team"), (self.hr, "organization")):
            response = self.as_user(person).get(f"{CALENDAR}{name}/", MARCH)
            self.assertEqual(response.status_code, 200, name)
            self.assertEqual(len(response.data["events"]), 1, name)
            self.assertNotIn("reason", response.data["events"][0])
            self.assertNotIn("Test reason", response.content.decode())  # the text of the reason itself

    def test_invalid_month_or_filter_values_are_rejected(self):
        client = self.as_user(self.emp)
        for params in ({"year": 2027, "month": 13}, {"year": 1990, "month": 1}, {"year": "abc"}, {"leave_type": "x"}):
            self.assertEqual(client.get(f"{CALENDAR}my/", params).status_code, 400, params)

    def test_team_and_organization_calendars_are_limited_by_role(self):
        self.assertEqual(self.as_user(self.emp).get(f"{CALENDAR}team/", MARCH).status_code, 403)
        self.assertEqual(self.as_user(self.emp).get(f"{CALENDAR}organization/", MARCH).status_code, 403)
        self.assertEqual(self.as_user(self.mgr).get(f"{CALENDAR}organization/", MARCH).status_code, 403)
        self.assertEqual(self.as_user(self.hr).get(f"{CALENDAR}team/", MARCH).status_code, 403)