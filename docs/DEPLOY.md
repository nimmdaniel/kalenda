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

## Opening a public self-hosted instance

Use a persistent Docker host with inbound 80/443 and DNS pointing a dedicated hostname to it.
The standalone file below serves the web and API together over HTTPS, and keeps API and Postgres
ports private. It creates a fresh database and migrates it before starting the API. Do not copy
an existing cloud deployment's environment or import its database at this step.

Create an untracked `.env.selfhost` (restrict it with `chmod 600`) with:

```dotenv
KALENDA_DOMAIN=booking.example.com
POSTGRES_PASSWORD=replace-with-random-hex
ADMIN_TOKEN=replace-with-another-random-hex
TELEMETRY_ENABLED=false
SMTP_HOST=mail.example.com
SMTP_PORT=587
SMTP_FROM=kalenda@example.com
SMTP_USERNAME=kalenda@example.com
SMTP_PASSWORD=replace-with-smtp-password
BOOKING_NOTIFY_EMAIL=owner@example.com
```

Generate each random value independently with `openssl rand -hex 32`. The mail transport
uses verified STARTTLS on port 587; for implicit TLS use port 465 and `SMTP_IMPLICIT_TLS=true`.
Do not use a local-only system calendar or live payment credentials as substitutes for testing.

```sh
docker compose --env-file .env.selfhost -f compose.selfhost.yml up -d --build
curl -fsS https://booking.example.com/api/health/live
curl -fsS https://booking.example.com/api/booking/eventtypes
```

Open `/admin`, set actual bookable hours in Europe/Vienna and make a temporary test event.
This stack uses its own persistent calcurse calendar; it does not read the owner's existing
Google Calendar. Use dedicated time windows until external calendar sync is verified.
Before replacing a customer link: take a slot as a guest with a controlled inbox,
verify the written booking in the admin view and the same slot no longer being offered,
open the HTTPS confirmation/cancellation link from the email, cancel and verify the slot is
available again. Remove the test event. Verify any paid event separately in Stripe test mode
including webhook confirmation; do not send a live charge. Back up the DB and calendar volumes
before upgrades. Replacing links on other sites or reprinting flyers comes after this check.
