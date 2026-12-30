#!/usr/bin/env bash
# Apply Alembic migrations to the Postgres behind a Vercel deployment.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${1:-$ROOT/.env.vercel.local}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE — pull env from Vercel first:" >&2
  echo "  cd $ROOT && vercel link && vercel env pull .env.vercel.local" >&2
  exit 1
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL not set in $ENV_FILE" >&2
  exit 1
fi

echo "Running alembic upgrade head against remote Postgres …"
cd "$ROOT/packages/py/db"
uv run alembic upgrade head
echo "Done."