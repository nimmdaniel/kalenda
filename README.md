# Kalenda

Self-hosted Calendly-style booking (FastAPI + TanStack Start).

## Docs

- [Public booking flow](docs/BOOKING.md) — guest `/b/{slug}` → confirmation
- [Admin bookings (host)](docs/ADMIN_BOOKINGS.md) — `/app/bookings`, API, migrations
- [Manual release QA](docs/QA-CHECKLIST.md) — guest, admin, payment-expiry and failure checks
- [Deploy](docs/DEPLOY.md)
- [Product plan](docs/PLAN.md)
- [Firmen-Themes](docs/THEMES.md) — Self-Hosting plus firmeneigenes Theme, Vorlage und Beispiele

## Dev

- API: `uv run --directory apps/api python -m api.dev` (:3000)
- Web: `cd apps/web && bun run dev` (:3001, proxies `/api`)

For local development with Neon, set `DATABASE_URL` in the root `.env` to the
development branch's PostgreSQL URL. To resolve the URL at startup instead, run
`uv run --directory apps/api python -m api.dev --neon-api` with `NEON_API_KEY`,
`NEON_PROJECT_ID`, `NEON_BRANCH_ID`, `NEON_DATABASE`, and `NEON_ROLE` in
`~/.env/kalenda.env` or in the shell environment. Use the ID of your development
branch. This option is only used by the local API launcher.
- Migrations: `cd packages/py/db && uv run alembic upgrade head`

## Tests

```bash
cd apps/api && uv run pytest tests/test_admin_bookings_epic14.py tests/test_booking_epic13.py
cd apps/web && bun test ./src/app/bookings/
```
