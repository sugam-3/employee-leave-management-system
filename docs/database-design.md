# Database design

PostgreSQL, created and changed only through Django migrations. Django prefixes each table with its app
name (for example `employees_employee`). Foreign keys use `PROTECT` wherever history matters, so a
department, user or leave type that is still in use cannot be deleted by accident. Deactivation is
used instead.

## Relationships

```mermaid
erDiagram
    USER ||--|| EMPLOYEE : "has profile"
    DEPARTMENT ||--o{ EMPLOYEE : contains
    EMPLOYEE ||--o{ EMPLOYEE : "manages"
    EMPLOYEE ||--o{ LEAVE_BALANCE : has
    LEAVE_TYPE ||--o{ LEAVE_BALANCE : defines
    EMPLOYEE ||--o{ LEAVE_APPLICATION : submits
    LEAVE_TYPE ||--o{ LEAVE_APPLICATION : "is of type"
    USER |o--o{ LEAVE_APPLICATION : reviews
    LEAVE_APPLICATION ||--o{ APPROVAL_LOG : "has history"
    USER ||--o{ APPROVAL_LOG : "acted in"
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ PASSWORD_RESET_TOKEN : requests
```

## Tables

### `accounts_user` (custom user model)

| Column | Notes |
| --- | --- |
| id | primary key |
| email | unique, lowercased, max 150; used to log in |
| username | always equal to the email (kept unique) |
| password | Django password hash, never plain text |
| role | `EMPLOYEE`, `MANAGER` or `HR_ADMIN` (indexed) |
| is_active | inactive accounts cannot log in; their records are kept |
| is_staff, is_superuser, date_joined, last_login | standard Django fields |

### `accounts_passwordresettoken` (added for password recovery)

| Column | Notes |
| --- | --- |
| user_id | foreign key to user (cascade) |
| token_hash | unique SHA-256 hash; the token itself is never stored |
| expires_at, used_at, created_at | one-time use, short expiry |

Index: `(user, created_at)` for the per-account rate limit.

### `departments_department`

`name` (unique), `description`, `is_active`, `created_at`, `updated_at`.

### `employees_employee`

| Column | Notes |
| --- | --- |
| user_id | one-to-one with user (protect) |
| employee_code | unique, upper-case |
| full_name, phone, job_title, hire_date | profile data |
| department_id | protect |
| manager_id | self reference to another employee, nullable (protect) |
| created_at, updated_at | |

Constraint `employee_not_own_manager`. Index on `full_name`. Application rules: only employees (not
managers or HR) have a reporting manager, and that manager must have the Manager role.

### `leaves_leavetype`

`name` (unique), `description`, `annual_allowance` (decimal, check `>= 0`), `is_paid`,
`requires_attachment`, `is_active`, `created_at`.

### `leaves_leavebalance`

| Column | Notes |
| --- | --- |
| employee_id, leave_type_id | protect |
| year | calendar year |
| allocated_days, used_days | decimal(6,2), both checked `>= 0` |
| updated_at | |

Unique constraint on `(employee, leave_type, year)`. Remaining leave = allocated − used.

### `leaves_leaveapplication`

| Column | Notes |
| --- | --- |
| employee_id, leave_type_id | protect |
| start_date, end_date | check `end_date >= start_date` |
| total_days | decimal, check `> 0`, always calculated by the server |
| reason | text |
| attachment | optional private file |
| status | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED` (indexed) |
| reviewed_by_id | user who decided, nullable (protect) |
| reviewed_at, reviewer_comment | |
| created_at, updated_at | |

Indexes: `(employee, status)` and `(start_date, end_date)`.

### `leaves_approvallog` (audit trail)

`leave_application_id` (protect), `action_by_id` (protect), `action`
(`SUBMITTED`, `APPROVED`, `REJECTED`, `CANCELLED`), `remarks`, `created_at`. Rows are only ever added.

### `leaves_holiday`

`name`, `date` (unique), `description`, `created_at`.

### `leaves_organizationsettings` (added for configurable working days)

A single row (id is always 1): `working_days` (JSON list of weekday numbers, Monday = 0), `updated_at`.

### `notifications_notification`

`user_id` (cascade), `title`, `message`, `is_read`, `created_at`. Index `(user, is_read, -created_at)`.

## Rules the database enforces on its own

| Rule | Mechanism |
| --- | --- |
| One account per email, one employee code per person | unique constraints |
| One balance per employee, leave type and year | unique constraint |
| No negative allocations or used days | check constraints |
| Leave cannot end before it starts, or have zero days | check constraints |
| Nobody is their own reporting manager | check constraint |
| History cannot be orphaned | `PROTECT` foreign keys |

## Rules enforced in code inside a transaction

Approving a request locks the application row, then the employee row, then the balance row, re-checks
the status, adds the days to `used_days`, records the decision and the audit log, and creates the
notification, all or nothing. Two people approving at the same moment cannot both succeed. Cancelling
approved leave restores the days under the same locks. Two automated tests run these races in real
threads against PostgreSQL.

A consistency check (`leaves/invariants.py`) is used in tests: for every balance, `used_days` must equal
the total of the approved leave behind it.
