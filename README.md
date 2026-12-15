# Kalenda

Self-hosted Calendly-style booking (FastAPI + TanStack Start).

## Docs

- [Public booking flow](docs/BOOKING.md) — guest `/b/{slug}` → confirmation
- [Admin bookings (host)](docs/ADMIN_BOOKINGS.md) — `/app/bookings`, API, migrations
- [Deploy](docs/DEPLOY.md)
- [Product plan](docs/PLAN.md)
- [Firmen-Themes](docs/THEMES.md) — Self-Hosting plus firmeneigenes Theme, Vorlage und Beispiele

## Lokal starten in 2 Minuten

Voraussetzung: Docker, `uv`, `bun`.

```bash
cp .env.example .env
cp apps/web/.env.example apps/web/.env
make dev
```

`make dev` startet Postgres (`docker compose`, nur der Service `db`), spielt Alembic ein und startet API (:3000) und Web (:3001). Es seedet nicht und baut die API-/Web-Images nicht.

Demo-Host im zweiten Terminal (idempotent, darf mehrfach laufen):

```bash
make seed
```

Das legt Trainerin Mara Keller an, drei Event-Types (Erstgespräch, Körperanalyse, Personal Training) und Beispielbuchungen in Vergangenheit und Zukunft.

Nacht-Reset nur mit Schalter. Ohne `DEMO_MODE` löscht `make demo-reset` nichts.

```bash
# in der Root-.env: DEMO_MODE=1
make demo-reset
```

Cron: `0 3 * * * cd /pfad/zu/kalenda && DEMO_MODE=1 make demo-reset`

Die API liest die Root-`.env` (`packages/py/env/src/env/_base.py`). Die kommentierte Liste aller API-Variablen liegt in `apps/api/.env.example`. Web-Variablen: `apps/web/.env.example`. Fixture-Fallback in der Buchungs-Daten-Schicht gibt es nur außerhalb eines Produktions-Builds.

Typisierten Client neu erzeugen: `make gen-api`.

Einzelprozesse, falls nötig:

- API: `uv run --directory apps/api python -m api.dev` (:3000)
- Web: `cd apps/web && bun run dev` (:3001, proxies `/api`)
- Migrationen: `cd packages/py/db && uv run alembic upgrade head`

## Tests

```bash
cd apps/api && uv run pytest tests/test_admin_bookings_epic14.py tests/test_booking_epic13.py
cd apps/web && bun test ./src/app/bookings/
```