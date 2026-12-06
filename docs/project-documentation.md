# Project documentation

## 1. Purpose

Organizations often handle leave through paper forms and email: requests get lost, balances are calculated by
hand, and nobody has a reliable record. ELMS puts the whole process in one place with clear roles, automatic
calculation, an audit trail, and reports.

## 2. Roles and permissions

| Capability | Employee | Manager | HR administrator |
| --- | --- | --- | --- |
| Apply for, track and cancel (pending) own leave | yes | yes | yes |
| See own balances, calendar and notifications | yes | yes | yes |
| See direct reports and their balances | | yes | |
| Approve or reject requests | | their team's | managers' and other HR's |
| Team calendar | | yes | |
| Organization calendar, all applications, approval history | | | yes |
| Manage employees, departments, leave types, holidays, working days | | | yes |
| Allocate and adjust balances | | | yes |
| Cancel approved leave (restores the balance) | | | yes (not their own) |
| Reports and CSV export | | | yes |

Permissions are enforced by the API on every request. Hiding a button in the screen is only a convenience.
Records a person may not see simply do not exist for them (404), so changing an ID in a URL reveals nothing.

## 3. The leave lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: employee submits
    PENDING --> APPROVED: reviewer approves (balance deducted)
    PENDING --> REJECTED: reviewer rejects (reason required)
    PENDING --> CANCELLED: owner or HR cancels
    APPROVED --> CANCELLED: HR cancels (balance restored)
```

Who reviews: an employee's request goes to their reporting manager, a manager's to an HR administrator, an HR
administrator's to another HR administrator. If there is no other HR administrator the request waits; it is never
approved automatically.

## 4. Business rules

**Working days.** The server counts only days that are working days (configurable by HR, Monday to Friday by
default) and not holidays. Example: Sunday 6 December to Tuesday 8 December 2026 is 2 days (Monday and Tuesday).
A holiday that falls on a weekend is not counted twice.

**Submitting.** End date not before start date; one calendar year per request; not before the hire date; no overlap
with the person's pending or approved leave; for paid leave the days must fit in `allocated − used − days already
pending`; unpaid leave needs no balance; a required supporting document must be attached.

**Balances.** Nothing is deducted when a request is submitted. Approval adds the days to `used_days` (and re-checks the
balance, because HR may have changed it). Rejection changes nothing. Cancelling approved leave gives the days back
exactly once.

**Accounts.** Deactivating an employee blocks login at once and signs them out everywhere, but keeps their history.
A manager with active reports, or a department with active employees, cannot be deactivated first.

## 5. Architecture

**Frontend.** A React single-page application. Pages are grouped by area (`employee`, `manager`, `admin`, `common`),
sharing components and services. All server calls go through one Axios client that copies the CSRF token into a
header and silently refreshes an expired session once. A small `useApiQuery` hook gives every screen consistent
loading and error states.

**Backend.** Django REST Framework, one Django app per concern: `accounts` (login, permissions, password reset),
`employees`, `departments`, `leaves` (types, balances, applications, approvals, calendar, holidays),
`notifications` and `reports`. Business rules live in `services.py` files; views stay thin.

**Database.** PostgreSQL. See [database-design.md](database-design.md).

## 6. Security design

| Concern | How it is handled |
| --- | --- |
| Passwords | Django's password hashing and validators; reset by one-time hashed tokens |
| Sessions | Short-lived JWTs in HttpOnly cookies; rotation and blacklist; sign-out everywhere on password change or deactivation |
| CSRF | Required header on every change; cookies are SameSite=Lax; trusted origins list |
| Authorization | Default-deny; role permission classes; per-request scoping of querysets |
| Abuse | Rate limits on login, password reset and the whole API; rate limiting does not trust a spoofable proxy header |
| Uploads | Allow-listed type, 5 MB limit, content signature check, random file names, never served from a public URL |
| Data leaks | Generic error pages in production; reasons never on calendars or exports; CSV formula protection |
| Transport (production) | HTTPS redirect, HSTS, secure cookies, `nosniff`, frame protection; admin site disabled |
| Secrets | Environment variables only; `.env` is never committed |

## 7. Testing

- **Backend: 243 tests** (Django test runner). They cover authentication, permissions, every business rule, the
  approval workflow, calendars, reports, security checks, demo data, and database integrity. Two tests run real
  simultaneous requests in threads to prove a balance cannot be deducted twice.
- **Frontend: 69 tests** (Vitest and Testing Library): form validation, role-based routing, the API client's CSRF and
  refresh behaviour, tables and their loading, error and empty states, and the calendar.
- **Continuous integration:** GitHub Actions runs everything, plus lint and the production build, on each push.
- **Manual checks:** each phase had a browser checklist covering all three roles and mobile width.

## 8. Requirements coverage

| Module | Implemented in |
| --- | --- |
| 1 Authentication | Cookie JWT login, refresh, logout, `me`, change and reset password, role redirect |
| 2 Employee management | HR create, edit, search, filter, deactivate; manager assignment |
| 3 Departments | CRUD with deactivation rules and employee list |
| 4 Leave types | Configurable allowance, paid flag, document requirement |
| 5 Leave applications | Form with live calculation, history, cancellation, uploads |
| 6 Approval | Pending queue, review page with balance, approve and reject with remarks, audit log |
| 7 Balances | Per type and year; allocate and adjust; consistency checks |
| 8 Calendar | Personal, team, organization; holidays; month and year navigation |
| 9 Notifications | In-app list, unread count, mark one or all as read (polling) |
| 10 Reports | Overview, monthly, department, leave type, yearly; filters; CSV |

## 9. Assumptions and limitations

- Whole days only; no half days
- One calendar year per request
- Polling instead of real-time push for notifications
- A new holiday does not change requests that were already submitted
- Time zone is configurable but defaults to UTC

## 10. Future work

Half-day leave, cross-year requests, email notifications, an HR override for absent managers, calendar sync
(iCal), and an audit viewer for HR.

## 11. Glossary

- **Balance:** the days of one leave type allocated to one person for one year.
- **Pending:** submitted and waiting for a decision.
- **Reviewer:** the person allowed to approve or reject a given request.
- **CSRF:** an attack where another website tricks your browser into sending a request; blocked by the required header.
- **JWT:** a signed token proving who you are, here kept in cookies that scripts cannot read.
