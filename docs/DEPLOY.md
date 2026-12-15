# Kalenda deployen

Zwei fertige Wege. Für Daniel ist Weg A der kurze: Web und API als Vercel-Services, Postgres über `DATABASE_URL` (Neon oder der Postgres-Anbieter im Vercel-Projekt). Weg B ist ein einzelner VPS mit Docker. Dieses Dokument legt keine Accounts an und enthält keine Secrets.

`vercel.json` bindet `/api/*` an den Service `api` (`apps/api`, FastAPI) und den Rest an `web` (`apps/web`, TanStack Start / Nitro). Die API liest das Schema nicht von selbst. Ohne Alembic fehlt die Tabelle `event_type`.

## Weg A — Vercel und Postgres

1. Vercel-Projekt aus diesem Repo verbinden (Team und Projekt existieren bereits als `kalenda`, Production-Alias `https://kalenda-dev.vercel.app`). Eine eigene Domain kommt im Vercel-Dashboard auf denselben Production-Deploy. Kein zweites Projekt anlegen, solange dieser Alias reicht.
2. Postgres anlegen (Neon oder Vercel Postgres) und die Connection-URL als `DATABASE_URL` setzen. Die API akzeptiert `postgres://`, `postgresql://` und `postgresql+asyncpg://`. Parameter `sslmode` und `channel_binding` werden für asyncpg umgeschrieben.
3. Im Vercel-Projekt unter Settings → Environment Variables, für Production:

   | Name | Pflicht | Inhalt |
   | --- | --- | --- |
   | `DATABASE_URL` | ja | Postgres-URL, nur im Dashboard |
   | `ADMIN_TOKEN` | ja | langes Zufallsgeheimnis für `/api/admin` |
   | `APP_BASE_URL` | ja | öffentliche Origin, z. B. `https://kalenda-dev.vercel.app` |
   | `CORS_ORIGIN` | ja | dieselbe Origin |
   | `GCAL_TIMEZONE` | ja | `Europe/Vienna` |
   | `BOOKING_NOTIFY_EMAIL` | ja | Daniels Empfänger für Buchungsmails |
   | `KALENDA_PRODUCTION` | ja | `1` — `make seed` verweigert dann |
   | `SMTP_HOST` | für Mail | SMTP-Server |
   | `SMTP_PORT` | für Mail | `587` (STARTTLS) oder `465` |
   | `SMTP_FROM` | für Mail | Absenderadresse |
   | `SMTP_USERNAME` | für Mail | Login |
   | `SMTP_PASSWORD` | für Mail | Passwort, nur im Dashboard |
   | `SMTP_IMPLICIT_TLS` | für Mail | `1` bei Port 465, sonst leer |
   | `CALENDAR_BACKEND` | nein | leer lassen. Google-Kalender ist kein Go-live-Schritt |

   Stripe-Variablen leer lassen. Preise sind Anzeige.

   Lokal dieselben Namen in `.env.example`. Werte gehören in `.env` oder ins Dashboard, nicht ins Repo. `apps/web/.env.example` erklärt `VITE_API_URL`: auf Vercel leer lassen, der Service bindet `API_URL`. Nur ein getrennt gebautes Web (Cloudflare Pages) setzt `VITE_API_URL` auf die API-Origin.

4. Variablen lokal ziehen, nicht committen:

   ```bash
   vercel link
   vercel env pull .env.vercel.local
   ```

5. Schema einspielen. Der Befehl seedet nicht:

   ```bash
   set -a && source .env.vercel.local && set +a
   make migrate-prod
   ```

6. Daniels Terminarten anlegen (idempotent, kein Demo-Katalog):

   ```bash
   make setup-daniel
   ```

7. Deploy: Git-Integration bei Push auf `master`, oder aus dem Repo-Root `vercel --prod`. Der Production-Alias muss auf einen Deploy mit Status READY zeigen.
8. Health prüfen:

   ```bash
   curl -fsS https://kalenda-dev.vercel.app/api/health/live
   curl -fsS https://kalenda-dev.vercel.app/api/health/ready
   curl -fsS https://kalenda-dev.vercel.app/api/booking/eventtypes
   ```

   `live` antwortet, sobald der Prozess steht. `ready` ist 200, wenn die harten Abhängigkeiten antworten, sonst 503. `eventtypes` ist 200 mit einer JSON-Liste, sobald die Migration durch ist. Vor der Migration ist 500 (`relation "event_type" does not exist`) der erwartete Zustand.

`make seed` und `make demo-reset` nicht gegen diese Datenbank. Mit `KALENDA_PRODUCTION=1` beendet `make seed` sofort und schreibt nichts.

## Weg B — ein VPS mit Docker

Ein Host mit Docker, eingehenden Ports 80 und 443, DNS auf den Host. Frische Datenbank, keine Kopie der Cloud-Datenbank.

`.env.selfhost` anlegen (`chmod 600`), nicht committen:

```dotenv
KALENDA_DOMAIN=booking.example.com
POSTGRES_PASSWORD=replace-with-random-hex
ADMIN_TOKEN=replace-with-another-random-hex
KALENDA_PRODUCTION=1
GCAL_TIMEZONE=Europe/Vienna
TELEMETRY_ENABLED=false
SMTP_HOST=mail.example.com
SMTP_PORT=587
SMTP_FROM=kalenda@example.com
SMTP_USERNAME=kalenda@example.com
SMTP_PASSWORD=replace-with-smtp-password
BOOKING_NOTIFY_EMAIL=owner@example.com
APP_BASE_URL=https://booking.example.com
```

```sh
docker compose --env-file .env.selfhost -f compose.selfhost.yml up -d --build
```

Die Compose-Datei migriert, bevor die API startet. Danach auf dem Host, mit derselben `DATABASE_URL` wie der Stack:

```sh
make setup-daniel
curl -fsS https://booking.example.com/api/health/live
curl -fsS https://booking.example.com/api/booking/eventtypes
```

Lokales `docker compose up --build` (ohne `compose.selfhost.yml`) ist die Entwicklungsvariante, nicht der öffentliche Weg. Migration dort:

```sh
docker compose run --rm api uv run --frozen --no-dev --directory packages/py/db alembic upgrade heads
```

## Was bewusst nicht in diesem Weg liegt

- Keine neuen Stripe-, Neon- oder Vercel-Accounts durch ein Skript.
- Kein Demo-Seed (`Mara Keller`) in Produktion.
- Google-Kalender im Admin ist ein lokaler Entwurf und kein Produktionsschritt.
