# PLAN.md — kalenda: tiefe Ausarbeitung der Epics

**Scope-Hinweis (Owner-Entscheid 2026-12-12):** Der private Solo-Business-Usecase (Daniel als Coach) ist NICHT der ganze Scope — kalenda ist primär als an Firmen anbietbare Software gedacht. **B2B-Modell = Self-Hosting pro Firma** (eigener Docker-Compose auf eigenem VPS, eigene Domain/Daten; siehe Epic #4). KEIN shared Multi-Tenant-SaaS, daher auch kein Org-Modell/RLS nötig. Multi-Trainer (Epic #22) bleibt pro Instanz. Whitelabel pro Instanz: das Angebot und die Theme-Vorlagen stehen in [`THEMES.md`](THEMES.md) (Dienstleistung, nicht das Live-Kit in `apps/web`).

Stand: 2026-12-12. Epics: nimmdaniel/kalenda #5–#23. Reihenfolge: #5 (TZ) → #6 (Regeln) → #7 (Intake) → #23 (Admin-UI) → #17 (Video) → #18 (Reminder) → Rest.

---

## Epic #5 — Gast-Timezone

**Problem:** Slots werden in `GCAL_TIMEZONE` (Europe/Vienna) gerechnet und angezeigt; ein Gast in anderer TZ sieht falsche Zeiten.

**Design:**
- Frontend: `Intl.DateTimeFormat().resolvedOptions().timeZone` als `tz` Query-Param an `GET /api/booking/availability` und Feld im `POST /bookings`.
- API: `tz: str = "Europe/Vienna"` (validiert via `zoneinfo`, 422 bei ungültig). Slot-Berechnung läuft in Gast-TZ: Fenster-Zeiten bleiben Europe/Vienna (Business-Regeln), aber Generierung und Darstellung in Gast-TZ; interne Speicherung immer aware UTC.
- Buchung: `start` bleibt ISO mit Offset; Server validiert gegen Fenster in Europe/Vienna.
- Frontend-Rendering: `toLocaleString("de-AT", { timeZone: tz })`.

**Acceptance:** Gast mit tz=America/New_York sieht Slots in seiner Lokalzeit, Buchung landet korrekt in calcurse (Vienna-Zeit); ungültige TZ → 422.

## Epic #6 — Buchungsregeln (Buffer, Lead-Time, Max/Termin)

**Datenmodell (Migration 0002):** `event_type` um `min_lead_hours: int = 0`, `max_bookings_per_day: int | null`.

**Regeln in `availability.py` und `bookings.py`:**
1. **Buffer:** zwei Termine brauchen `buffer_minutes` Abstand — Availability filtert Slots, die mit < buffer an bestehende Buchung grenzen; Buchungs-Check ebenso.
2. **Lead-Time:** `start >= now + min_lead_hours` (Serverzeit), sonst 422.
3. **Max/Tageslimit:** bestätigte Buchungen des Event-Typs am selben Tag (Europe/Vienna) < max, sonst 409 "Tageslimit erreicht".

**Acceptance:** Admin setzt min_lead_hours=24 → Buchung morgen abgelehnt; buffer=15 → 10:00-Buchung blockt 10:30-Slot nicht mehr; max=2 → dritte Buchung 409.

## Epic #7 — Intake-Fragen

**Datenmodell (Migration 0002):** `event_type.intake_fields: JSON` = `[{"key","label","type":text|textarea|select,"required":bool,"options":[...]}]`; `booking.answers: JSON`.

**Flow:** Admin-API verwaltet Schema; `/b/<slug>` rendert Felder dynamisch; `POST /bookings` validiert Pflichtfelder (422 mit Feldliste); Antworten landen in `booking.answers`, in der Bestätigungsmail und in der Kalender-Description.

**Acceptance:** Event-Typ mit Pflichtfrage "Ziel des Coachings?" → Buchung ohne Antwort 422; mit Antwort Mail + calcurse enthalten die Antwort.

## Epic #23 — Admin-Web-UI (`/admin`)

Login mit `ADMIN_TOKEN` (Session-Storage) → Event-Typen CRUD (Liste, Anlegen, Bearbeiten, Deaktivieren) + Buchungsliste (Filter Status/Datum, Storno, No-Show). Baut auf `/api/admin/*` auf; später #20 Analytics hier sichtbar.

## Epic #17 — Video-Link

`VIDEO_PROVIDER` env (none|meet|zoom). gog/gcal: conferenceData via API; calcurse: Link in Description. Link in Mail + Bestätigungsseite. Zoom später über API-Key.

## Epic #18 — Reminder

APScheduler im API-Lifespan (oder externer Cron): alle 15 min bestätigte Buchungen mit `start - 24h/1h` im Fenster scannen, `reminder_sent` JSON-Flags an Booking, Mail via gog. De-Dup über Flags.

## Epic #19 — Zahlung (Stripe)

`event_type.price_cents`; paid types: `POST /bookings` legt pending Buchung + Stripe Checkout Session an, Mail mit Payment-Link; Webhook `/api/webhooks/stripe` (Signatur prüfen) setzt `payment_status=paid` + confirmed. Refund bei Storno (optional).

## Epic #20 — Analytics/No-Shows

`booking.status` um `no_show` erweitern; Admin-Übersicht: Counts created/cancelled/no_show pro Zeitraum; Conversion = bookings / availability-views (Pageviews loggen optional).

## Epic #21 — Waitlist

Tabelle `waitlist` (event_type_id, guest_email, slot_date, created_at); `POST /bookings/waitlist`; bei Storno: Mail an Waitlist des Tages.

## Epic #22 — Round-Robin / Multi-Trainer (B2B) ✅ (0008_trainers)

Implementiert: `trainer`-Tabelle (name, email, active, optional eigener `calcurse_data_dir`/`gcal_calendar_id` — leer = instanzweiter Kalender), `event_type.assigned_trainer_ids` (leer = alle aktiven Trainer), `booking.trainer_id`. Round-Robin wählt den Trainer mit den wenigsten bestätigten Buchungen heute (Business-TZ), Tie-Break: wenigste in 7 Tagen, dann am längsten nicht zugewiesen, dann Name; Trainer deren eigener Kalender im Slot busy ist, werden übersprungen (409 wenn alle busy). Overlap-/Tageslimit-Checks sind trainer-scoped. `GET /availability?trainer_id=…` filtert auf einen Trainer. Admin: CRUD `/api/admin/trainers` (DELETE = deaktivieren), Trainer-Tab im Admin-Web, Zuweisung per Checkbox im Event-Typ-Formular, Trainer-Spalte in der Buchungsliste, Trainer-Name in Buchungs-Mails und Public-API. Offen: Multi-Tenant/Org-Modell + Supabase RLS (kommt mit #4 Deploy).

## Epic #24 — CRM-Integration (EspoCRM, optional)

Self-Hosting per Docker (offizielle `espocrm/espocrm`-Images). Kopplung: Stripe-paid/neue Buchung → Webhook an EspoCRM (Deal/Contact anlegen); umgekehrt CRM-Kontakt bucht über kalenda. Details bei Umsetzung.

## später: #2 gcal produktiv, #4 Deploy

#2: nur `CALENDAR_BACKEND=gcal` in `.env` + Test. #4: Web→Firebase Hosting, API→Cloud Run, DB→Supabase (`DATABASE_URL`), Funnel-Pfad — plus `docker-compose.yml` für Self-Hosting (API + Postgres + Web + optional EspoCRM), damit das Bundle mit einem Compose-File läuft.
