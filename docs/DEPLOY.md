# DEPLOY.md — kalenda

## Vercel (dev cloud, seit 2025-12) — **Primary path**

Monorepo mit [`vercel.json`](../vercel.json): **Services** `api` (FastAPI, `apps/api`) + `web` (Nitro, `apps/web`).  
`/api/*` wird an die API geroutet; Web und API teilen sich die Origin.

| Ressource | Detail |
|-----------|--------|
| Projekt | `kalenda` (Team **vitalos1**) |
| Production-URL | **https://kalenda-dev.vercel.app** |
| Postgres | Vercel/Neon über **`DATABASE_URL`** (im Vercel-Projekt, nicht ins Repo) |
| Web → API lokal build | `apps/web/.env.production`: `VITE_API_URL=https://kalenda-dev.vercel.app` nur für CF/Pages; auf Vercel bindet `vercel.json` **`API_URL`** same-origin |

### Erst-Setup / DB-Schema

Die API verbindet sich sofort, aber **ohne Alembic gibt es keine Tabellen** → `GET /api/booking/eventtypes` liefert 500 (`relation "event_type" does not exist`).

```bash
cd /path/to/kalenda
vercel link                    # Projekt kalenda, Team vitalos1
vercel env pull .env.vercel.local
chmod +x scripts/vercel-db-migrate.sh
./scripts/vercel-db-migrate.sh .env.vercel.local
```

Danach prüfen:

```bash
curl -fsS https://kalenda-dev.vercel.app/api/health/ready
curl -fsS https://kalenda-dev.vercel.app/api/booking/eventtypes
```

`.env.vercel.local` ist gitignored — nie committen.

### Deploy (CLI)

Von Repo-Root (nach `git push` auf `master` optional zusätzlich):

```bash
vercel --prod
# oder Preview:
vercel
```

Git-Integration deployt bei Push; **Production-Alias** (`kalenda-dev.vercel.app`) muss im Vercel-Dashboard auf einen **READY**-Deploy zeigen, wenn Preview-Builds fehlschlagen.

**Typischer Web-Build-Fehler (behoben ab Legal-Routes):** Prerender crawlt `/datenschutz` und `/impressum` — Routes `apps/web/src/routes/datenschutz.tsx` und `impressum.tsx` müssen existieren.

### Env (Vercel Dashboard → Project → Settings)

Mindestens: `DATABASE_URL`, `ADMIN_TOKEN`, `APP_BASE_URL` (z. B. `https://kalenda-dev.vercel.app`), `CORS_ORIGIN` (gleiche Origin bei Services meist unnötig). Optional SMTP (`SMTP_*` aus `.env.example`), Stripe, `BOOKING_NOTIFY_EMAIL`.

### Build lokal wie CI

```bash
bun install
cd apps/web && bun run build
```

---

## Self-hosting (docker-compose)

Voraussetzung: Docker + Compose, `.env` aus `.env.example` befüllt (mindestens `ADMIN_TOKEN`, `POSTGRES_PASSWORD`).

```bash
docker compose up --build
docker compose --profile espocrm up --build   # optional EspoCRM
```

- Migrationen: `docker compose run --rm api uv run --frozen --no-dev --directory packages/py/db alembic upgrade head`
- Web-Build-Arg `VITE_API_URL` für Same-Host: leer oder `http://localhost:3000`

### Standalone (`compose.selfhost.yml`)

Vollständiger HTTPS-Stack mit Caddy — siehe unten im Abschnitt **Opening a public self-hosted instance** (unverändert).

---

## Cloudflare Pages (statisches Web, optional)

Nur **Web**-Artefakt; API bleibt auf Vercel (oder Self-Host):

```bash
cd apps/web && bun run build
CLOUDFLARE_ACCOUNT_ID=<id> wrangler pages deploy apps/web/.output/public --project-name kalenda --branch main
```

`VITE_API_URL` beim Build auf die API-Origin setzen (z. B. `https://kalenda-dev.vercel.app`).  
Live-Preview: https://kalenda-6d7.pages.dev

---

## Legacy / andere Ziele

- **Cloud Run + Supabase** war früher in Issue #4 skizziert — durch **Vercel Services + Postgres** ersetzt für Dev/Cloud.
- Stripe-Webhook: `https://<deine-api-origin>/api/payments/webhook`

---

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

```sh
docker compose --env-file .env.selfhost -f compose.selfhost.yml up -d --build
curl -fsS https://booking.example.com/api/health/live
curl -fsS https://booking.example.com/api/booking/eventtypes
```

Open `/admin`, seed event types, run the guest booking smoke test described in the self-host patch docs, then point customer links at the new host.
### Solo-Betrieb auf Vercel mit Google OAuth

Gmail API und Calendar API im Google-Projekt aktivieren. Für Kalenda einen
eigenen OAuth-Client verwenden und mit dem Inhaberkonto Offline-Zugriff
bewilligen (Scopes unter https://www.googleapis.com/auth/ mit den Endungen
`gmail.send`, `calendar.events.owned` und `calendar.freebusy` für den eigenen
Hauptkalender). Den lokalen gog-Keyring nicht übertragen.

Serverseitig in Vercel Production setzen und anschließend neu deployen:

- `KALENDA_GOOGLE_CLIENT_ID`, `KALENDA_GOOGLE_CLIENT_SECRET` und
  `KALENDA_GOOGLE_REFRESH_TOKEN` aus diesem OAuth-Flow als Secrets.
- `CALENDAR_BACKEND=google_api`, `GCAL_CALENDAR_ID=primary`.
- `GMAIL_API_ENABLED=true`, `BOOKING_NOTIFY_EMAIL` auf die autorisierte
  Absenderadresse setzen. Diese erhält auch die Inhaberbenachrichtigung.

Vor Freischaltung einen belegten Zeitraum prüfen, eine eigene Testbuchung
inklusive ICS und Verwaltungslink kontrollieren und wieder stornieren.
Bestehende Buchungen anderer Kalender-Backends vor dem Wechsel abgleichen.
Der neue Modus löscht nur selbst markierte Google-Termine.

Für einen neuen Solo-Client im Google-Cloud-Projekt die Calendar API und Gmail API aktivieren,
den OAuth-Zustimmungsbildschirm konfigurieren und einen **Desktop-App**-Client als JSON
herunterladen. Der Kalenderinhaber kann den Offline-Zugriff lokal freigeben:

```bash
bash scripts/google-solo-auth.sh /pfad/zur/oauth-client.json
```

Der Befehl nutzt eine isolierte gcloud-Konfiguration und legt die Zugangsdaten in
`~/.env/kalenda-google.env` ab. Dort können sie für Kalenda in Vercel übernommen werden.
Für öffentliche Bestätigungs- und Kalenderlinks `APP_BASE_URL=https://vos-kalenda.vercel.app`
verwenden. Bei einem externen OAuth-Client im Google-Testmodus laufen Refresh-Tokens nach
sieben Tagen ab, wenn Kalender- oder Gmail-Berechtigungen angefordert werden.
