# DEPLOY.md — kalenda self-hosting & cloud

## Self-hosting (docker-compose)

Voraussetzung: Docker + Compose, `.env` aus `.env.example` befüllt (mindestens `ADMIN_TOKEN`, `POSTGRES_PASSWORD`).

```bash
docker compose up --build                 # DB + API (:3000) + Web (:3001)
docker compose --profile espocrm up --build   # zusätzlich EspoCRM (:8082) + MariaDB
```

- API liest `.env` via `env_file`, `DATABASE_URL` zeigt auf den `db`-Service.
- Web baut mit `VITE_API_URL` (Build-Arg) — für reines Self-Hosting `http://localhost:3000` lassen.
- Migrationen: `docker compose run --rm api uv run --frozen --no-dev --directory packages/py/db alembic upgrade head` (oder beim API-Start manuell; lokal: `packages/py/db` mit `alembic upgrade head`).

## Cloud (geplant, Issue #4)

- Web → Firebase Hosting (statischer Export) oder Cloudflare Pages
- API → Cloud Run (Image aus `deploy/docker/Dockerfile.api`)
- DB → Supabase (nur `DATABASE_URL` auf asyncpg-Supabase-URL umstellen)
- Stripe-Webhook-Endpunkt in der Stripe-Konsole auf `https://<api>/api/payments/webhook`
- EspoCRM produktiv als eigener Container/VM mit `ESPOCRM_BASE_URL` + API-Key (Administration → API)
