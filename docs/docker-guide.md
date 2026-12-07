# Running ELMS with Docker

Docker lets anyone run the whole project, including the database, without installing Python, Node.js or
PostgreSQL. You only need Docker.

## What you need

- **Docker Desktop** (Windows or macOS) or Docker Engine with the Compose plugin (Linux)
- Ports **8000** and **5173** free (stop any local `runserver` or `npm run dev` first)

Check it works: `docker --version` and `docker compose version`.

## Run the demo (one command)

From the project folder:

```bash
docker compose up --build
```

The first run downloads the base images and builds the project (a few minutes). After that it starts in seconds.
When the logs say the backend is running and Vite is ready, open:

- **Website:** <http://localhost:5173>
- **API health check:** <http://localhost:8000/api/v1/health/>

Always use `localhost`, not `127.0.0.1`, so the login cookies work.

### Demo accounts

Everyone has the password `Demo-Password-1!` (change it by setting `DEMO_PASSWORD` before starting).

| Role | Email |
| --- | --- |
| HR administrator | `admin@example.com` |
| Manager | `manager@example.com`, `manager2@example.com` |
| Employee | `employee@example.com`, `employee2@example.com` ... `employee8@example.com` |

The demo data has 11 people, 5 departments, 5 leave types, balances, holidays, and sample pending, approved,
rejected and cancelled requests.

### Everyday commands

| Task | Command |
| --- | --- |
| Start in the background | `docker compose up -d` |
| Stop (keeps your data) | `docker compose down` |
| Stop and **delete all data** (fresh start) | `docker compose down -v` |
| Watch the logs | `docker compose logs -f backend` |
| Rebuild after changing dependencies | `docker compose up --build` |
| Run the backend tests | `docker compose exec backend python manage.py test` |
| Run the frontend tests | `docker compose exec frontend npm test` |
| Open a Django shell | `docker compose exec backend python manage.py shell` |

"Forgot password" emails are printed in the backend logs (`docker compose logs backend`) because the demo uses
the console email backend.

## Editing code with live reload

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

This also mounts your `backend` and `frontend` folders into the containers, so saving a file updates the running
app. (On Windows this is a little slower than running without Docker.)

## Production-like setup

This is what a real server would run: gunicorn behind nginx, the website and the API on **one address**, no demo
data, and real secrets required.

```bash
copy prod.env.example prod.env
```

Edit `prod.env` and fill in `DJANGO_SECRET_KEY` and `DB_PASSWORD`. Then:

```bash
docker compose --env-file prod.env -f docker-compose.prod.yml up --build
```

Open <http://localhost:8080>. There are no accounts yet, so create the first HR administrator (it asks for a password):

```bash
docker compose --env-file prod.env -f docker-compose.prod.yml exec backend python manage.py create_hr_admin --email you@company.com --name "Your Name"
```

Stop with `docker compose --env-file prod.env -f docker-compose.prod.yml down`. Run only one setup at a time.

On a real server behind HTTPS, set `PUBLIC_URL=https://your-domain`, `COOKIE_SECURE=True` and `SSL_REDIRECT=True`
in `prod.env`, and put a TLS-terminating proxy (or the nginx setup in [deployment-guide.md](deployment-guide.md)) in front.

## How it is put together

```bash
docker-compose.yml        demo: db + backend + frontend (Vite dev server)
docker-compose.dev.yml    adds live reload
docker-compose.prod.yml   production-like: db + backend (gunicorn) + web (nginx)
backend/Dockerfile        Python image; docker-entrypoint.sh migrates, loads demo data, then starts the server
frontend/Dockerfile       stages: dev server, build, nginx
frontend/nginx.conf       serves the website and forwards /api/ to the backend
```

Your data lives in Docker **volumes** (`postgres_data` for the database, `media_data` for uploaded leave documents),
so it survives `docker compose down` and is only removed by `down -v`.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "port is already allocated" | Something else uses 8000 or 5173. Stop your local `runserver` / `npm run dev`, or another container. |
| `docker: command not found` or "cannot connect to the Docker daemon" | Start Docker Desktop and wait until it is running. |
| `exec ... no such file or directory` for the entrypoint | Line endings were changed to Windows style. Run `git add --renormalize .`, then rebuild with `docker compose build --no-cache`. |
| Login says "could not connect to server" | Use <http://localhost:5173> (not 127.0.0.1), and check <http://localhost:8000/api/v1/health/> . |
| Backend keeps restarting | `docker compose logs backend` shows why; the last lines usually name the problem. |
| Strange old data or errors after changing the database settings | `docker compose down -v` and start again. |

## Security notes

The demo compose file contains a throwaway password and secret key. They are only safe because the demo is local.
Never publish the demo setup on a network. For anything real, use the production-like setup with your own secrets.
