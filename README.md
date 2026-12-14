# Kalenda

Self-hosted Calendly-style booking (FastAPI + TanStack Start).

## Docs

- [Public booking flow](docs/BOOKING.md) — guest `/b/{slug}` → confirmation
- [Admin bookings (host)](docs/ADMIN_BOOKINGS.md) — `/app/bookings`, API, migrations
- [Deploy](docs/DEPLOY.md)
- [Product plan](docs/PLAN.md)
- [Firmen-Themes](docs/THEMES.md) — Self-Hosting plus firmeneigenes Theme, Vorlage und Beispiele

## Dev

- API: `uv run --directory apps/api python -m api.dev` (:3000)
- Web: `cd apps/web && bun run dev` (:3001, proxies `/api`)
- Migrations: `cd packages/py/db && uv run alembic upgrade head`

## Tests

```bash
cd apps/api && uv run pytest tests/test_admin_bookings_epic14.py tests/test_booking_epic13.py
cd apps/web && bun test ./src/app/bookings/
```