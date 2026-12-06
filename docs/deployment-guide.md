# Deployment guide

This guide puts ELMS on one Linux server (Ubuntu 24.04 is assumed) using nginx, gunicorn and PostgreSQL, with
the website and the API on **one address** such as `https://leave.example.com`. Serving both from one address
means the login cookies are first-party and no cross-site settings are needed.

> Never use `production.env.template` on your own computer. It turns on HTTPS-only behaviour.

## 1. Prepare the server

```bash
sudo apt update && sudo apt install -y python3-venv python3-dev libpq-dev postgresql nginx git curl
# Node 22 for building the frontend
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo adduser --system --group --home /opt/elms elms
```

Point your domain's DNS A record at the server before step 7.

## 2. Create the database

```bash
sudo -u postgres psql
```

```sql
CREATE DATABASE elms_db;
CREATE USER elms_user WITH PASSWORD 'a-long-random-password';
ALTER DATABASE elms_db OWNER TO elms_user;
\q
```

## 3. Get the code and install the backend

```bash
sudo -u elms git clone https://github.com/YOUR-USERNAME/employee-leave-management-system.git /opt/elms/app
cd /opt/elms/app/backend
sudo -u elms python3 -m venv venv
sudo -u elms venv/bin/pip install -r requirements-prod.txt
```

## 4. Configure the environment

```bash
sudo -u elms cp production.env.template .env
sudo -u elms nano .env      # fill in every empty value; set your real domain
```

Generate the secret key with `venv/bin/python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"`.
Protect the file: `sudo chmod 600 .env`.

## 5. Initialize the application

```bash
sudo -u elms venv/bin/python manage.py migrate
sudo -u elms venv/bin/python manage.py collectstatic --noinput
sudo -u elms venv/bin/python manage.py create_hr_admin --email you@company.com --name "Your Name"
sudo -u elms venv/bin/python manage.py check --deploy
```

`check --deploy` lists any security setting that is still weak. Fix what it reports. (Do not run `seed_demo_data`
on a real server; it refuses to run when debug is off.)

## 6. Run the API with gunicorn

Create `/etc/systemd/system/elms.service`:

```ini
[Unit]
Description=ELMS API (gunicorn)
After=network.target postgresql.service

[Service]
User=elms
Group=www-data
WorkingDirectory=/opt/elms/app/backend
ExecStart=/opt/elms/app/backend/venv/bin/gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now elms
curl http://127.0.0.1:8000/api/v1/health/    # expect: {"status": "ok", "database": "connected"}
```

(Django reads `backend/.env` itself, so the service needs no extra environment file. The health check works
over plain HTTP from the server itself because the proxy header is only trusted from nginx; if it redirects,
use `curl -H "X-Forwarded-Proto: https" ...`.)

## 7. Build the frontend

```bash
cd /opt/elms/app/frontend
sudo -u elms cp .env.production.example .env.production
sudo -u elms npm ci
sudo -u elms npm run build
sudo mkdir -p /var/www/elms && sudo rsync -a --delete dist/ /var/www/elms/
```

## 8. nginx

Create `/etc/nginx/sites-available/elms`:

```nginx
server {
    listen 80;
    server_name leave.example.com;

    client_max_body_size 6m;           # leave documents are limited to 5 MB
    root /var/www/elms;
    index index.html;

    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options DENY always;
    add_header Referrer-Policy same-origin always;

    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri /index.html;    # the React app handles its own routes
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/elms /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 9. HTTPS

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d leave.example.com
```

Certbot adds the certificate and the http to https redirect, and renews automatically. After HTTPS works, you may
raise `SECURE_HSTS_SECONDS` in `.env` to `31536000` and restart: `sudo systemctl restart elms`.

## 10. Housekeeping

**Clean old login tokens** (daily, as the `elms` user's cron):

```bash
0 3 * * * cd /opt/elms/app/backend && ./venv/bin/python manage.py flushexpiredtokens
```

**Back up** the database and the uploaded documents:

```bash
pg_dump -U elms_user -h localhost elms_db | gzip > elms-$(date +%F).sql.gz
tar czf elms-media-$(date +%F).tar.gz /opt/elms/app/backend/media
```

**Rate limiting across workers:** the default in-memory cache is per worker. For stricter limits, configure a shared cache
(Redis or a database cache) in `settings.py`.

## 11. Updating to a new version

```bash
cd /opt/elms/app && sudo -u elms git pull
cd backend && sudo -u elms venv/bin/pip install -r requirements-prod.txt
sudo -u elms venv/bin/python manage.py migrate
sudo -u elms venv/bin/python manage.py collectstatic --noinput
sudo systemctl restart elms
cd ../frontend && sudo -u elms npm ci && sudo -u elms npm run build && sudo rsync -a --delete dist/ /var/www/elms/
```

To roll back: `git checkout <previous-commit>`, repeat the steps, and restore the database backup if a migration changed data.

## Go-live checklist

- [ ] `DJANGO_DEBUG=False`, a new `DJANGO_SECRET_KEY`, real `DJANGO_ALLOWED_HOSTS`
- [ ] `python manage.py check --deploy` reports nothing important
- [ ] HTTPS works; the cookies are marked Secure; HTTP redirects to HTTPS
- [ ] `ENABLE_ADMIN=False`; no demo accounts; the first HR administrator was created with `create_hr_admin`
- [ ] SMTP email works (try "Forgot password")
- [ ] `.env` is not in Git and only readable by its owner
- [ ] Backups are scheduled and a restore was tested once
- [ ] Application logs are reviewed (`journalctl -u elms`)

## Trying the production build on your own computer (optional)

```bash
cd frontend
npm run build
npm run preview
```

This serves the built site at <http://localhost:4173>. For it to talk to your local API, add `http://localhost:4173` to
`CORS_ALLOWED_ORIGINS` in `backend\.env`, set `VITE_API_BASE_URL=http://localhost:8000/api/v1` in `frontend\.env.production`,
and restart the backend. Remember to remove those afterwards.

On Windows, gunicorn does not run; for a Windows server use `pip install waitress` and
`waitress-serve --listen=127.0.0.1:8000 config.wsgi:application`, or use WSL or Docker.
