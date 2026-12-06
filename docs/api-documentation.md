# API documentation

Base URL: `http://localhost:8000/api/v1/` (in production, the same address as the website plus `/api/v1/`).

## How authentication works

1. `GET /auth/csrf/` sets a `csrftoken` cookie that JavaScript may read.
2. `POST /auth/login/` checks the email and password and sets two **HttpOnly** cookies: `elms_access`
   (15 minutes) and `elms_refresh` (1 day, sent only to `/auth/`). No token appears in the response body.
3. Every request must send cookies (`withCredentials`). Every `POST`, `PUT`, `PATCH` and `DELETE` must also send
   the `X-CSRFToken` header with the value of the `csrftoken` cookie.
4. When the access cookie expires (401), `POST /auth/refresh/` issues a new pair and blacklists the old
   refresh token.

In tools such as Postman, call `/auth/csrf/` first, log in, and add the `X-CSRFToken` header yourself.

## Conventions

**Pagination** (list endpoints): `?page=2&page_size=20` (default 10, maximum 100).

```json
{ "count": 42, "next": "http://.../?page=3", "previous": "http://.../?page=1", "results": [ ... ] }
```

**Search, filter, order:** `?search=`, `?ordering=-created_at`, plus the filters listed per endpoint.

## Errors

| Status | Meaning | Body example |
| --- | --- | --- |
| 400 | Validation failed | `{"end_date": ["End date cannot be earlier than the start date."]}` or `{"detail": ["..."]}` |
| 401 | Not signed in, or the session expired | `{"detail": "Authentication credentials were not provided."}` |
| 403 | Signed in, but not allowed (or CSRF failed) | `{"detail": "You do not have permission to perform this action."}` |
| 404 | Not found, **or not yours to see** | `{"detail": "Not found."}` |
| 429 | Rate limit reached | `{"detail": "Request was throttled. Expected available in 41 seconds."}` |

Decimals (days) are sent as strings such as `"3.00"`. Dates are `YYYY-MM-DD`.

Rate limits: login 10 per minute; password reset 5 per hour; everything else 60 per minute for visitors
and 600 per minute for signed-in users.

## Authentication

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/auth/csrf/` | anyone | sets the CSRF cookie |
| POST | `/auth/login/` | anyone | `{ "email", "password" }` returns `{ "user": {...} }` and sets cookies. 401 wrong details, 403 deactivated account |
| POST | `/auth/refresh/` | refresh cookie | rotates the tokens |
| POST | `/auth/logout/` | anyone | blacklists the refresh token, clears cookies (204) |
| GET | `/auth/me/` | signed in | the current user, with the employee profile, department and manager |
| POST | `/auth/change-password/` | signed in | `{ "old_password", "new_password", "confirm_password" }`; signs out other devices |
| POST | `/auth/forgot-password/` | anyone | `{ "email" }`; always the same answer, so accounts cannot be discovered |
| POST | `/auth/reset-password/` | valid token | `{ "token", "new_password", "confirm_password" }`; one use only |

Example login response:

```json
{
  "user": {
    "id": 4, "email": "employee@example.com", "role": "EMPLOYEE", "is_active": true,
    "employee": {
      "id": 4, "employee_code": "EMP004", "full_name": "Eli Employee", "phone": "",
      "job_title": "Software Engineer", "hire_date": "2022-01-10",
      "department": { "id": 2, "name": "Information Technology" },
      "manager": { "id": 2, "full_name": "Mira Manager" }
    }
  }
}
```

## Employees (HR writes; managers can read their direct reports)

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `/employees/` | HR: all. Manager: own team | filters `department`, `manager`, `is_active`, `role`; search name, code, email, job title |
| POST | `/employees/` | HR | creates the account and profile together |
| GET | `/employees/{id}/` | HR, or the employee's manager | |
| PUT, PATCH | `/employees/{id}/` | HR | `is_active` here activates or deactivates |
| DELETE | `/employees/{id}/` | HR | deactivates (never deletes). Cannot deactivate yourself, or a manager with active reports |

Create body: `email`, `password`, `role`, `employee_code`, `full_name`, `phone`, `department`, `job_title`,
`hire_date`, `manager` (employees only).

## Departments (HR only)

| Method | Path | Notes |
| --- | --- | --- |
| GET, POST | `/departments/` | list shows `employee_count` (active employees); filter `is_active` |
| GET, PUT, PATCH | `/departments/{id}/` | cannot be deactivated while it has active employees |
| DELETE | `/departments/{id}/` | deactivates, same rule |
| GET | `/departments/{id}/employees/` | the people in the department |

## Leave types, settings and holidays

| Method | Path | Who |
| --- | --- | --- |
| GET | `/leave-types/` | everyone (employees see active types only) |
| POST, PUT, PATCH, DELETE | `/leave-types/` and `/leave-types/{id}/` | HR (DELETE deactivates) |
| GET | `/settings/organization/` | everyone: `{ "working_days": [0,1,2,3,4] }` (Monday = 0) |
| PATCH | `/settings/organization/` | HR |
| GET | `/holidays/` | everyone; filters `year`, `from_date`, `to_date` |
| POST, PATCH, DELETE | `/holidays/` and `/holidays/{id}/` | HR; dates are unique |

## Leave balances

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `/leave-balances/my/?year=2027` | everyone | your own balances; includes `remaining_days`, `pending_days`, `available_days` |
| GET | `/leave-balances/` | HR: all. Manager: own team | filters `employee`, `leave_type`, `year`, `department` |
| POST | `/leave-balances/allocate/` | HR | creates missing balances only (see below) |
| PATCH | `/leave-balances/{id}/` | HR | `{ "allocated_days": "25" }`; cannot go below days already used |

Allocate body: `{ "year": 2028, "scope": "all" | "department" | "employee", "department": id, "employee": id, "leave_type": id, "allocated_days": "20" }`.
`allocated_days` needs a specific `leave_type`. Existing balances are never overwritten. Returns `{ "created": 15, "skipped": 0 }`.

## Leave applications

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `/leave-applications/` | everyone (own leave) | `multipart/form-data`: `leave_type`, `start_date`, `end_date`, `reason`, optional `attachment` |
| POST | `/leave-applications/preview/` | everyone | same fields minus reason and file; returns the days and balance without saving |
| GET | `/leave-applications/` | HR: all. Manager: team and own. Employee: own | filters `status`, `leave_type`, `employee`, `department`, `year`, `from_date`, `to_date` |
| GET | `/leave-applications/my/` | everyone | only your own |
| GET | `/leave-applications/{id}/` | owner, their manager, HR | includes `history` and `can_cancel` |
| PATCH | `/leave-applications/{id}/cancel/` | see below | optional `{ "remarks" }` |
| GET | `/leave-applications/{id}/attachment/` | same as detail | protected download |

Rules checked by the server: end not before start; one calendar year only; not before the hire date; at
least one working day (weekly days off and holidays are not counted); no overlap with a pending or
approved request; enough paid-leave balance after the days already pending; required document present;
an employee needs an active reporting manager. Days sent by the client are ignored.

Cancel: the owner cancels a pending request. HR can cancel pending or approved leave (approved leave
restores the balance exactly once), but not their own approved leave.

Example preview response:

```json
{
  "total_days": "3.00", "year": 2027, "is_paid": true, "requires_attachment": false,
  "calendar_days": 3, "weekly_off_days": 0, "holiday_days": 0,
  "balance": { "allocated_days": "18.00", "used_days": "0.00", "pending_days": "0.00",
               "remaining_days": "18.00", "available_after_request": "15.00" }
}
```

## Approvals (managers and HR)

An employee's request is reviewed by their manager. A manager's request by HR. An HR administrator's by
another HR administrator. Nobody reviews their own.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/approvals/pending/` | requests waiting for **you**, oldest first |
| GET | `/approvals/history/` | decided requests. Manager: their team. HR: everyone |
| GET | `/approvals/{id}/` | application, the employee's `balance`, and `can_review` |
| POST | `/approvals/{id}/approve/` | `{ "remarks": "optional" }`; deducts the balance in one transaction |
| POST | `/approvals/{id}/reject/` | `{ "remarks": "required" }`; the balance is untouched |

A request that was already decided returns 400 ("already been approved"). A request you may not review returns 404.

## Calendar and notifications

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `/calendar/my/?year=2027&month=3` | everyone | your approved and pending leave |
| GET | `/calendar/team/` | managers | approved leave of your team and yourself |
| GET | `/calendar/organization/` | HR | approved leave of everyone; filter `department`, `leave_type` |
| GET | `/notifications/` | everyone | your own, newest first; filter `is_read` |
| GET | `/notifications/unread-count/` | everyone | `{ "unread_count": 3 }` |
| PATCH | `/notifications/{id}/read/` | owner | |
| POST | `/notifications/mark-all-read/` | everyone | `{ "updated": 3 }` |

Calendar responses contain `events`, `holidays` and `weekly_off_days`. They never contain the leave reason.

## Dashboard and reports

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `/dashboard/` | everyone | `my_leave` for everyone, plus `team` (managers) or `organization` (HR) and `on_leave_today` |
| GET | `/reports/overview/` | HR | totals, status counts, on leave today, `yearly_usage` |
| GET | `/reports/monthly/` | HR | one row per month, zero-filled |
| GET | `/reports/department/` | HR | headcount, requests, days, average days per employee |
| GET | `/reports/leave-types/` | HR | requests, days, share of total |
| GET | `/reports/export/` | HR | CSV download of the matching applications |

Report filters: `start_date`, `end_date` (default: this calendar year, maximum five years), `department`,
`leave_type`, `status`. A request belongs to the period of its **first day**. The charts describe approved
leave unless `status` says otherwise. The CSV never includes reasons, and protects against spreadsheet formula injection.

## Health

`GET /health/` returns `{ "status": "ok", "database": "connected" }` (503 when the database is unreachable).
