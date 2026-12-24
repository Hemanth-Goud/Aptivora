#!/usr/bin/env bash
# Production start: update the tables, add demo data to an empty database, run the API.
set -e
alembic upgrade head
python -m app.database.seed
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --proxy-headers --forwarded-allow-ips="*"
