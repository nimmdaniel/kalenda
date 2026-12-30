# Admin bookings (Epic 14)

Host overview at `/app/bookings` (admin token) with server-side filters and pagination.

**Dashboard:** `/app/` shows „Heute“ + „Nächste 7 Tage“ (`BookingsHomeSummary`), linking to the full list.

**Empty state:** Upcoming tab with no bookings shows share/copy booking link (`BookingsEmptyState`).

## API

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/admin/bookings` | `status=upcoming\|past\|cancelled`, `q`, `eventType`, `from`, `to`, `cursor`, `limit` → `{ items, next_cursor, counts? }` |
| GET | `/api/admin/bookings/{id}` | Detail incl. `cancel_token`, phone, timezone |
| POST | `/api/admin/bookings/{id}/cancel` | JSON `{ "reason": "optional" }` |
| POST | `/api/admin/bookings/{id}/no-show` | unchanged |

Auth: `Bearer ADMIN_TOKEN` (instance admin). Per-host JWT scoping is a later epic.

## Migration `0010_epic14_cancel_meta`

- `booking.cancel_reason`, `booking.cancelled_at`
- Index `ix_booking_trainer_start` on `(trainer_id, start)`

## Events (logs only until Phase 4 mail)

- `booking.cancelled` via `api.booking_events.booking_cancelled`

## Tests

```bash
uv run pytest apps/api/tests/test_admin_bookings_epic14.py
cd apps/web && bun test src/app/bookings/groupDays.ts  # optional
```