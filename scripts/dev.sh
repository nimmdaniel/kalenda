#!/usr/bin/env bash
# Postgres (compose service db), Alembic, API :3000, Web :3001.
# Does not seed and does not build the API or web images.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Export KEY=VALUE lines from the root .env without overriding the process environment.
if [ -f .env ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      ''|\#*) continue ;;
    esac
    key="${line%%=*}"
    val="${line#*=}"
    case "$key" in
      *[!A-Za-z0-9_]*) continue ;;
    esac
    if [ -z "${!key+x}" ]; then
      export "$key=$val"
    fi
  done < .env
fi

: "${POSTGRES_USER:=postgres}"
: "${POSTGRES_PASSWORD:=postgres}"
: "${POSTGRES_DB:=kalenda}"
# Code default points at database "postgres". Compose creates "kalenda".
if [ -z "${DATABASE_URL:-}" ]; then
  export DATABASE_URL="postgresql+asyncpg://${POSTGRES_USER}:${POSTGRES_PASSWORD}@127.0.0.1:5432/${POSTGRES_DB}"
fi

docker compose up -d db

echo "Warte auf Postgres…"
ready=0
for _ in $(seq 1 30); do
  if docker compose exec -T db pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
if [ "$ready" != 1 ]; then
  echo "Postgres nicht bereit." >&2
  exit 1
fi

bash tools/uv.sh run --directory packages/py/db alembic upgrade head

api_pid=""
web_pid=""
cleanup() {
  if [ -n "$api_pid" ]; then
    kill "$api_pid" 2>/dev/null || true
  fi
  if [ -n "$web_pid" ]; then
    kill "$web_pid" 2>/dev/null || true
  fi
}
trap cleanup INT TERM EXIT

echo "API :3000, Web :3001"
bash tools/uv.sh run --directory apps/api python -m api.dev &
api_pid=$!
(cd apps/web && bun run dev) &
web_pid=$!

wait "$api_pid" "$web_pid"
