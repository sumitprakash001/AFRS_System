#!/bin/bash
# Start command for online hosting (e.g. Render): bash backend/start_services.sh
set -e
export PYTHONPATH=.

if [ -n "$CELERY_BROKER_URL" ] && [[ "$CELERY_BROKER_URL" != memory* ]]; then
  echo "Redis configured: starting Celery worker..."
  celery -A backend.celery_app worker --loglevel=INFO -P solo --without-gossip --without-mingle &
else
  echo "No Redis configured: background jobs will run inside the API."
fi

echo "Starting FastAPI API server..."
exec uvicorn backend.api.main:app --host 0.0.0.0 --port ${PORT:-8000}
