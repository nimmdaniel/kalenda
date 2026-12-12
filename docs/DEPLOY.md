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

## Cloudflare Pages (Web-Preview) — 2026-12-12

Web-Deploy als statische SPA auf Cloudflare Pages, Projekt `kalenda` (Account-ID via `CLOUDFLARE_ACCOUNT_ID`):

    cd apps/web && bun run build          # prerendered Shell -> .output/public (/, /admin)
    CLOUDFLARE_ACCOUNT_ID=<id> wrangler pages deploy apps/web/.output/public --project-name kalenda --branch main

Live: https://kalenda-6d7.pages.dev (Production = Branch `main`). SPA-Fallback via `apps/web/public/_redirects` (`/* /index.html 200`). API-Aufrufe gehen an `VITE_API_URL` (Default same-origin) — produktiv zeigt das auf die API (Cloud Run, Epic #4), lokal auf http://127.0.0.1:3000.
