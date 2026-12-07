#!/bin/sh
# Runs every time the backend container starts, then hands over to the real command.
set -e

echo "Applying database migrations..."
python manage.py migrate --noinput

if [ "$SEED_DEMO_DATA" = "true" ]; then
  echo "Loading demo data..."
  python manage.py seed_demo_data --password "${DEMO_PASSWORD:-Demo-Password-1!}"
fi

if [ "$COLLECT_STATIC" = "true" ]; then
  echo "Collecting static files..."
  python manage.py collectstatic --noinput
fi

exec "$@"