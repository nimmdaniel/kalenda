# RESULTS.md — my-app (kalenda) Worklog

Lokales Ergebnislog, nicht getrackt. Stand: 2026-12-11/12.

## Setup
- App via `mistral apps init my-app` in `~/.local/dev-kalenda/my-app`: TanStack Start (`apps/web`, :3001) + FastAPI (`apps/api`, :3000, `/api`) + managed Postgres.
- Dev-Postgres lokal als System-Postgres (`/tmp/pgdata`, Port 5432, trust + Passwort `postgres`), weil der Docker-Pull von timescaledb-ha zu lange brauchte. Migration per `python -m cli migrations` applied.

## Implementiert (Buchungs-API, Calendly-Ersatz)
- DB-Modelle `event_type` + `booking` (`packages/py/db/src/db/models/booking.py`), Alembic-Migration `0001_booking`.
- Env `packages/py/env/src/env/gcal.py`: `CALENDAR_BACKEND` (default `calcurse`), `CALCURSE_DATA_DIR`, `GCAL_SERVICE_ACCOUNT_FILE`, `GCAL_CALENDAR_ID`, `GCAL_TIMEZONE`, `BOOKING_SLOT_STEP_MINUTES`; deklariert in `.env.example`.
- Kalender-Backends:
  - `apps/api/src/api/calcurse_backend.py` — default. Create via `calcurse -i` (iCal, UID `kalenda-<uuid>`), freebusy via `calcurse -Q --from --to --format-apt "%s|%e|%m"`, Delete via `calcurse -P --filter-pattern <uid>`.
  - `apps/api/src/api/gcal.py` — optional addon (`CALENDAR_BACKEND=gcal` + Service-Account-JSON); ohne Key Dry-Run. Bei gcal wird calcurse zusätzlich als Busy-Quelle konsultiert.
  - `apps/api/src/api/calendar.py` — Dispatcher.
- Router-Gruppe `api/routers/api/booking/` (public, `segment="booking"`):
  - `GET /api/booking/eventtypes`
  - `GET /api/booking/availability?slug=&start_date=&end_date=` (Wochenfenster − calcurse/gcal busy − confirmed bookings)
  - `POST /api/booking/bookings` (409 bei Doppelbuchung, legt Kalender-Event an, `cancel_token`)
  - `GET /api/booking/bookings/{cancel_token}`, `POST /api/booking/bookings/{cancel_token}/cancel` (löscht Kalender-Event)
- Deps: `google-auth`, `httpx` via `tools/uv.sh add --package api-app`.

## Verifiziert (curl gegen localhost:3000)
- Migration applied; `event_type`/`booking` in Postgres.
- Event-Type `erstgespraech` (30 min, Mo 09–12 / Mi 14–17) angelegt.
- Buchung 15.12.2026 10:00 → 201, Event in `calcurse -d 12/15/2026` sichtbar, Slot aus Availability entfernt, Doppelbuchung → 409, Storno → 200 + calcurse-Event gelöscht + Slot wieder frei.

- **Buchungsseite** `apps/web/src/routes/b.$slug.tsx` (`/b/<slug>`): lädt Slots aus `/api/booking/availability`, Slot-Klick → Formular → `POST /api/booking/bookings`, Bestätigungsseite mit Cancel-Token. Verifiziert: `GET /b/erstgespraech` → 200, Proxy `/api/*` → :3000 funktioniert (Dev-Server :3001, API :3000, beides laufend).

## Deployment-Plan (beschlossen, noch nicht umgesetzt)
- Web (TanStack Start) → Firebase Hosting (neben der Business-Landingpage).
- API → Cloud Run (Mistral-Apps-Dockerfile; coach-api läuft eh schon dort); vorerst lokal + Tailscale-Funnel.
- DB später Supabase statt lokalem Postgres (nur `DATABASE_URL` tauschen).

- **Mail-Versand** (`apps/api/src/api/mail.py`, via `gog mail send`): Bestätigung an Gast + `BOOKING_NOTIFY_EMAIL` bei Buchung und Storno; Fehler werden geloggt, nie geworfen. Verifiziert: POST bookings → 201, cancel → 200.
- **Admin-API** `/api/admin/eventtypes` (Bearer `ADMIN_TOKEN`, fail-closed): GET list, POST create, PATCH /{slug}. Verifiziert: ohne Token 401, mit Token 201, neuer Typ auf `/api/booking/eventtypes` sichtbar.

## 2026-12-12 — Epics #5 #6 #7 implementiert
- #5 Timezone: `tz` Query-Param in /availability (ZoneInfo-validiert, 422) und `tz` im POST /bookings; Slots werden in Gast-TZ zurückgegeben, Fenster bleiben in Business-TZ; Buchung validiert gegen Weekly Windows in Europe/Vienna; Frontend sendet Browser-TZ und rendert mit timeZone.
- #6 Regeln: Migration 0002 (min_lead_hours, max_bookings_per_day auf event_type); Buffer in availability + Buchungs-Check (beidseitig), Lead-Time 422, Tageslimit 409. Admin-API exponiert die Felder.
- #7 Intake: intake_fields auf event_type, answers auf booking (Migration 0002); Validierung Pflicht/Select-Optionen -> 422 mit Feldliste; Antworten in calcurse-Description + Mail; Frontend rendert dynamische Felder. Zusaetzlich: Bestaetigungsmail bei Buchung (fehlte bisher).
- Verifiziert gegen laufende API: bad tz 422, NY-Slots mit -05:00, Buffer 409, Tageslimit 409, Intake 422, 201 mit Antworten, calcurse enthaelt Events.

## 2026-12-12 — Epic #23 Admin-Web-UI implementiert
- API: neues `apps/api/src/api/routers/api/admin/bookings.py` — `GET /api/admin/bookings` (Filter status/date_from/date_to/event_type_slug, mit Event-Typ), `POST /{id}/cancel` (teilt Logik mit oeffentlichem Cancel via `cancel_booking_row`), `POST /{id}/no-show` (409 bei storniert). Booking-Status um `no_show` erweitert.
- Web: neue Route `/admin` (`apps/web/src/routes/admin.tsx`): Token-Login (sessionStorage, 401 cleart), Event-Typen CRUD (Liste/Anlegen/Bearbeiten/Aktivieren), Buchungsliste mit Status-/Datumsfilter + Storno/No-Show. routeTree.gen.ts manuell ergaenzt (Dev-Server generiert hier nicht).
- Verifiziert: ohne/falschem Token 401; Liste mit Filter; no-show -> no_show, repeat 200, no-show auf cancelled 409; admin-cancel -> cancelled + calcurse-Event geloescht. `tsc --noEmit`: nur pre-existing Fehler in client-config.ts.

## 2026-12-12 — Epic #17 Video-Link implementiert
- Env `env/video.py`: `VIDEO_PROVIDER` (none|meet|zoom|link, default none) + `DEFAULT_VIDEO_LINK`.
- Migration 0003: `event_type.video_link`, `booking.video_url`. Admin-API + /admin-Feld dafür.
- Backends: gog create mit `--with-meet`/`--with-zoom` (gcal), hangoutLink/conferenceData wird als video_url gespeichert; calcurse hängt statischen Link an die Description. meet/zoom mit calcurse-Backend falten auf `link` zurück (sonst none).
- Mail + BookingPublic enthalten video_url; Bestätigungsseite zeigt den Link.
- Verifiziert: PATCH video_link ok; calcurse create_event mit link -> video_url gesetzt + Event angelegt/geloescht; Buchung mit provider=none -> 201, video_url null. gog --with-meet/--with-zoom existieren (gcal-Pfad ungetestet, da lokal calcurse aktiv).

## 2026-12-12 — Epic #18 Reminders implementiert
- Migration 0004: `booking.reminder_sent` JSON-Flag-Map. Env `env/reminders.py`: REMINDERS_ENABLED, REMINDER_OFFSETS_MINUTES (default 1440,60), REMINDER_POLL_SECONDS (900).
- `api/reminders.py`: asyncio-Scan (kein APScheduler nötig), Fenster [now+offset, now+offset+poll], De-Dup via Flag; Mail via gog (`send_reminder_mail`, inkl. video_url), Fehler geloggt nie geworfen. Start/Stop über Lifespan-Hooks (startup/reminders.py, shutdown/reminders.py vor DB-Dispose).
- Verifiziert: Buchung +24h -> scan sent=1, Flag gesetzt, zweiter Scan sent=0 (De-Dup), Cleanup via cancel.

## Epic #19 — Stripe-Zahlung (2026-12-12)
- `event_type.price_cents` (null/0 = gratis) + `booking.payment_status` (none|pending|paid|failed|expired), `stripe_session_id`, `stripe_payment_intent` — Migration 0005.
- Env `env/stripe.py`: STRIPE_SECRET_KEY/PUBLIC_KEY/WEBHOOK_SECRET, STRIPE_CURRENCY=eur, APP_BASE_URL. Sandbox-Keys aus ~/.env/coach.env in .env.
- Kein Stripe-SDK: Checkout Session per httpx POST an api.stripe.com; Webhook-Signatur (HMAC-SHA256 "t.payload", 300s Toleranz) selbst in `api/payments.py`.
- Bezahlte Buchung: Session wird angelegt, `payment_status=pending`, Response enthält `checkout_url`; Bestätigungsmails werden bis zum Webhook zurückgehalten. Gratis: unverändert, Mail sofort.
- Webhook `POST /api/payments/webhook`: `checkout.session.completed` → paid + Mails (idempotent), `checkout.session.expired` → expired. Fehlende Signatur/Secret → 400/503 (fail closed).
- Reminder-Scan überspringt `pending`-Buchungen. Web: Preisanzeige, Redirect auf `checkout_url`, Success via `?paid=1`.
- Test (Sandbox): Buchung coaching (49 €) → `cs_test_…` Checkout-URL, pending; signiertes `checkout.session.completed` → 200 paid, DB `paid`/`pi_test_123`; Bad-Sig → 400, Stale-Ts → 400; Gratis-Buchung → `none`, kein checkout_url.

## Epic #20 — Analytics/No-Shows (2026-12-12)
- `pageview`-Tabelle (Migration 0006): jeder Availability-Aufruf wird als `availability_view` geloggt.
- `GET /api/admin/analytics/summary?date_from&date_to` (default letzte 30 Tage, nach Buchungs-Start): Counts pro Status, pending-Zahlungen, Umsatz (paid), Aufrufe, Conversion gesamt + pro Event-Typ.
- Admin-Web: neuer Tab „Analytics" mit KPI-Kacheln + Tabelle pro Event-Typ.
- Test: Availability-Aufruf zählt als View; Zeitraum 13.–20.12. zeigt 2 confirmed / 5 cancelled / 1 no_show / 4900 Cent Umsatz; ohne Token 401.
