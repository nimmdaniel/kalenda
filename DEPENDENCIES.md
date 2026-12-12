# DEPENDENCIES.md — System- & Runtime-Abhängigkeiten von kalenda

Laufende Übersicht. Neue externe Abhängigkeit hier eintragen, sobald sie eingebunden wird.

## CLI-Tools (müssen auf dem Host installiert sein)

| Tool | Zweck im Projekt | Wo genutzt |
|---|---|---|
| `gog` (gogcli) | Google Calendar (events list/create/delete) + Mail-Versand (mail send) — nutzt bestehenden Google-Login, kein Service-Account | `apps/api/src/api/gog_backend.py`, `apps/api/src/api/mail.py` |
| `calcurse` | Primäres Kalender-Backend: Import (`-i`), Abfrage (`-Q --from --to --format-apt`), Löschen (`-P --filter-pattern`) | `apps/api/src/api/calcurse_backend.py` |
| `aerc` | Interaktive Mail-Triage (nur manuell, kein App-Backend) | — (manuell) |

## Services

| Service | Zweck | Config |
|---|---|---|
| Postgres (lokal: System-Postgres auf :5432; Produktion: Supabase) | event_type + booking Tabellen | `DATABASE_URL` / `POSTGRES_*` in `.env` |
| Firebase Hosting | Web-Deploy (später) | `firebase.json` (noch anzulegen) |
| Cloud Run | API-Deploy (später, coach-api läuft dort schon) | Mistral-Apps-Dockerfile `deploy/docker/Dockerfile.api` |

## App-Runtime

| Paket | Zweck |
|---|---|
| bun + uv (via `tools/uv.sh`) | Web-Dev/Build, Python-Lock/Run |
| FastAPI + SQLModel/Alembic | API + DB (`apps/api`, `packages/py/db`) |
| TanStack Start + Vite | Web (`apps/web`) |

## Umgebungsvariablen (siehe `.env.example`)

`CALENDAR_BACKEND` (calcurse|gcal), `CALCURSE_DATA_DIR`, `GCAL_CALENDAR_ID`, `GCAL_TIMEZONE`, `BOOKING_SLOT_STEP_MINUTES`, `BOOKING_NOTIFY_EMAIL`, `DATABASE_URL`.
