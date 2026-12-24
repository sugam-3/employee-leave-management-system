# Employee Leave Management System (ELMS)

![CI](https://github.com/sugam-3/employee-leave-management-system/actions/workflows/ci.yml/badge.svg)

A full-stack web application that replaces paper forms and email chains for leave requests.
Employees apply for leave and track it, managers approve or reject requests from their own team,
and HR administrators run the organization: accounts, departments, leave policies, balances,
holidays, calendars and reports.

Built as an 8th-semester Computer Engineering project (Internet and Intranet).

## Try it in one command (Docker)

With [Docker](https://www.docker.com/products/docker-desktop/) installed:

```
git clone https://github.com/YOUR-USERNAME/employee-leave-management-system.git
cd employee-leave-management-system
docker compose up --build
```

Then open **<http://localhost:5173>** and sign in as `admin@example.com`, `manager@example.com` or
`employee@example.com` with the password `Demo-Password-1!`. The demo includes sample data for all three roles.

Stop it with `Ctrl+C`; `docker compose down -v` also deletes the demo data. More options (live reload, a
production-like setup, tests inside containers) are in [docs/docker-guide.md](docs/docker-guide.md).

## Features

**Employees**

- Apply for leave with a live summary: working days, weekends and holidays excluded, balance before and after
- Upload a supporting document (PDF, PNG or JPG, up to 5 MB) when the leave type needs one
- Track every application, see the decision and the reviewer's reason, cancel pending requests
- Leave balances per leave type and year, a personal calendar, in-app notifications

**Managers**

- Review queue for their direct reports, with the employee's balance and "remaining after approval"
- Approve (optional remarks) or reject (reason required), approval history, team list and team calendar
- Their own leave goes to HR for approval

**HR administrators**

- Create and deactivate employee accounts, departments, reporting managers
- Configure leave types, yearly allowances, working days and public holidays
- Allocate and adjust leave balances; organization-wide calendar
- Analytics dashboard with charts (monthly, by department, by leave type, yearly) and CSV export

**Behind the scenes**

- Working days are calculated by the server, never trusted from the browser
- Approval and balance changes run in one database transaction, so a balance can never be deducted twice
- A complete audit trail of every submission, approval, rejection and cancellation

## Interface

A calm, graphite-and-ivory interface with a burnt-orange accent, in a **light and a dark theme** (the toggle is in
the top bar and on the sign-in page; the choice is remembered). It works from phone width up, the sidebar collapses
to an icon rail on desktop, and everything is usable by keyboard.

The colours, type scale, components and the rules behind them are in [docs/design-system.md](docs/design-system.md).
Colour contrast is checked by a test (`npm test`), and `npm run audit:classes` keeps fixed colours out of the code.

| Sign in | Dashboard (dark) |
| --- | --- |
| ![Sign in](docs/screenshots/sign-in-light.png) | ![HR dashboard](docs/screenshots/hr-dashboard-dark.png) |
| Apply for leave | Review a request |
| ![Apply for leave](docs/screenshots/apply-light.png) | ![Review screen](docs/screenshots/review-light.png) |

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, JavaScript, Tailwind CSS, React Router, Axios, React Hook Form, Recharts, Lucide |
| Backend | Python, Django, Django REST Framework, Simple JWT, django-filter, django-cors-headers |
| Database | PostgreSQL |
| Packaging and testing | Docker and Docker Compose, Django test runner, Vitest and Testing Library, GitHub Actions |

## Architecture

```
Browser (React app)  ──HTTPS──►  Django REST API  ──►  PostgreSQL
  routes, forms, charts            /api/v1/...            11 core tables
  Axios + cookies                  permissions, rules     constraints, indexes
```

Login uses short-lived JWTs stored in **HttpOnly cookies** (JavaScript cannot read them), with CSRF
protection, refresh-token rotation and a blacklist on logout. See
[docs/project-documentation.md](docs/project-documentation.md) for the full design.

## Screenshots

<!-- Add screenshots to docs/screenshots/ and uncomment these lines:
![Employee dashboard](docs/screenshots/employee-dashboard.png)
![Apply for leave](docs/screenshots/apply-leave.png)
![Manager review](docs/screenshots/manager-review.png)
![HR analytics](docs/screenshots/hr-reports.png)
-->

## Run it without Docker (Windows, Command Prompt)

**You need:** Python 3.12+, Node.js 20+, PostgreSQL 14+, Git.

### 1. Get the code

```
git clone https://github.com/YOUR-USERNAME/employee-leave-management-system.git
cd employee-leave-management-system
```

### 2. Create the database

```
psql -U postgres
```

Then, inside `psql` (choose your own password):

```sql
CREATE DATABASE elms_db;
CREATE USER elms_user WITH PASSWORD 'choose-a-strong-password';
ALTER DATABASE elms_db OWNER TO elms_user;
ALTER USER elms_user CREATEDB;
\q
```

`CREATEDB` lets the automated tests create their own temporary database.

### 3. Backend

```
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Open `backend\.env` and set `DJANGO_SECRET_KEY` and `DB_PASSWORD`. Generate a key with:

```
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

> **Use `.env.example` for your own computer.** `production.env.template` is only for a real server;
> using it locally turns on HTTPS-only behaviour and breaks the login.

Create the tables, load demo data, and start the server:

```
python manage.py migrate
python manage.py seed_demo_data --password Demo-Password-1!
python manage.py runserver
```

The API is at <http://localhost:8000/api/v1/> (health check: `/api/v1/health/`).

### 4. Frontend (a second Command Prompt)

```
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open **<http://localhost:5173>**. Always use `localhost`, not `127.0.0.1`, so the login cookies work.

## Demo accounts (local development only)

The demo data has one organization with 11 people, 5 departments, 5 leave types, balances, holidays, and sample
pending, approved, rejected and cancelled requests. All accounts share one password (`Demo-Password-1!` with Docker,
or whatever you passed to `--password`).

| Role | Email |
| --- | --- |
| HR administrator | `admin@example.com` |
| Manager (IT team of 4) | `manager@example.com` |
| Manager (Finance and Marketing team of 4) | `manager2@example.com` |
| Employee | `employee@example.com` (also `employee2` to `employee8`) |

These are demonstration accounts for local use only. Never use them in production.
To create a real first administrator on a server: `python manage.py create_hr_admin --email you@company.com --name "Your Name"`.

## Running the tests

With Docker:

```
docker compose exec backend python manage.py test
docker compose exec frontend npm test
```

Without Docker:

```
cd backend
venv\Scripts\activate
python manage.py test
```

```
cd frontend
npm test
```

## Project structure

```
employee-leave-management-system/
├── backend/            Django project: config/ plus the apps accounts, employees,
│                       departments, leaves, notifications, reports (and its Dockerfile)
├── frontend/           React app (src/: components, pages, layouts, routes, services, hooks, utils)
├── docs/               database design, API reference, project, deployment and Docker documentation
├── docker-compose*.yml demo, live-reload and production-like setups
└── .github/workflows/  continuous integration
```

## Documentation

- [Docker guide](docs/docker-guide.md): one-command run, live reload, production-like setup
- [Database design](docs/database-design.md): tables, relationships, constraints
- [API documentation](docs/api-documentation.md): every endpoint, with examples
- [Project documentation](docs/project-documentation.md): roles, workflows, business rules, security, testing
- [Deployment guide](docs/deployment-guide.md): putting it on a server, step by step

## Security highlights

- Passwords hashed by Django; JWTs in HttpOnly cookies; CSRF token required on every change
- Role-based permissions on every endpoint, with record-level checks (changing an ID in a URL reveals nothing)
- Rate limiting on login, password reset and the API as a whole
- Uploads checked by type, size and real file content, stored under random names, served only to people allowed to see them
- Spreadsheet-formula protection in CSV exports; leave reasons are never exported or shown on calendars
- Production settings for HTTPS, HSTS, secure cookies and security headers

## Known limitations

- A leave request cannot span two calendar years (submit one request per year)
- Leave is counted in whole days
- Notifications are fetched by polling (about once a minute), not pushed in real time
- Holidays added later do not recalculate requests that were already submitted
- HR cannot approve an employee's request when that employee's manager is unavailable (by design: normal approval stays with the manager)

## Possible future work

Half-day leave, leave across a year boundary, email notifications, an HR override for absent managers, and a mobile app.
