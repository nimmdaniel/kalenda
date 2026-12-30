# Public booking flow (Phase 1)

## Flow

Event list → `/{slug}` (datum/zeit) → Angaben → `/booking/{public_token}` Bestätigung.

`public_token` entspricht dem bestehenden `cancel_token` in der Datenbank (ein unguessable Token pro Buchung).

## API

| Methode | Pfad | Beschreibung |
|--------|------|----------------|
| POST | `/api/public/event-types/{slug}/bookings` | Gast bucht Slot + Angaben (Honeypot `website`, Rate-Limit/IP) |
| GET | `/api/public/bookings/{token}` | Bestätigungsdaten |
| GET | `/api/public/bookings/{token}/ics` | Kalender-Datei |

Legacy (weiter unterstützt): `/api/booking/bookings`, `/api/booking/bookings/{cancel_token}`.

Intern nach erfolgreicher Buchung: Log-Event `booking.created` (Phase 4: E-Mail).

## Datenmodell (Migration `0009_epic13_guest_fields`)

- `booking.guest_phone`, `booking.guest_timezone`
- `event_type.collect_guest_phone`

Overlap-Schutz: Transaktionslogik in `create_booking` (Slot + bestehende Bookings + Kalender busy). DB-Exclusion optional später.

## Neon

```bash
cd packages/py/db && uv run alembic upgrade head
```

Setze `DATABASE_URL` auf die Neon-Connection (siehe `.env.example`).

## Tests

- API: `uv run pytest apps/api/tests/test_booking_epic13.py`
- Web: `cd apps/web && bun test src/booking/bookingFormSchema.test.ts`