# Go-live für Daniel

Kalenda ersetzt das kostenlose Calendly für die eigenen Termine. Die Schritte stehen ausführlich in [DEPLOY.md](DEPLOY.md). Hier nur die Reihenfolge.

## Einmal

1. Vercel-Projekt `kalenda` und eine Postgres-Datenbank (Neon oder Vercel Postgres) bereithalten. Domain im Vercel-Dashboard auf den Production-Deploy legen, wenn `kalenda-dev.vercel.app` nicht die öffentliche Adresse bleiben soll.
2. Variablen setzen, Werte nur im Dashboard, nicht ins Repo. Pflicht: `DATABASE_URL`, `ADMIN_TOKEN`, `APP_BASE_URL`, `CORS_ORIGIN` (dieselbe Origin), `GCAL_TIMEZONE=Europe/Vienna`, `BOOKING_NOTIFY_EMAIL` (deine Empfängeradresse), `KALENDA_PRODUCTION=1`. Für Mails zusätzlich `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_USERNAME`, `SMTP_PASSWORD`. Stripe leer lassen. `CALENDAR_BACKEND` leer lassen.
3. Lokal die Variablen ziehen und das Schema spielen. Das seedet nicht:

   ```bash
   vercel link
   vercel env pull .env.vercel.local
   set -a && source .env.vercel.local && set +a
   make migrate-prod
   ```

4. Terminarten anlegen. Der Befehl ist idempotent und legt keine Demo-Buchungen an:

   ```bash
   make setup-daniel
   ```

   Dabei entstehen:

   - `/daniel/erstgespraech` — Kostenloses Erstgespräch, 20 Min, Zoom / Google Meet / Telefon, kostenlos. Beschreibung wörtlich aus Calendly „Digitales Erstgespräch (Advent)“. Der Satz sagt „30-minütigen“, buchbar sind 20 Minuten.
   - `/daniel/gym-check` — Gym-Check, 30 Min als Platzhalter, kostenlos, vor Ort. Beschreibung wörtlich aus Calendly „gratis Kennenlernen“.
   - `/daniel/coaching-one2one` — Coaching One2One, 40 Min, 80 € Anzeige. Kein Calendly-Text: das digitale Erstgespräch dort ist 30 Min und 25 €.
   - `/daniel/personal-training` — Personal Training, 60 Min, 120 € Anzeige. Kein Calendly-Text: „THE FIRE – Traningsstart“ ist ein geheimer Termin für bereits Bezahlte, kein öffentlicher 120-€-Termin.

   Ein erneutes `make setup-daniel` schreibt Titel, Beschreibung, Dauer, Preis, Ort und Folgeangebot neu. Wochenfenster und geschlossene Tage bleiben. Beschreibung im Admin ändern und danach den Befehl nicht noch einmal laufen lassen, sonst kommt der Text aus diesem Katalog zurück.

5. Deploy auf Production (`vercel --prod` oder Push auf `master`, sobald dieser Branch dort liegt).
6. Prüfen:

   ```bash
   curl -fsS "$APP_BASE_URL/api/health/live"
   curl -fsS "$APP_BASE_URL/api/health/ready"
   curl -fsS "$APP_BASE_URL/api/booking/eventtypes"
   ```

7. Im Admin (`/app`, Token ist `ADMIN_TOKEN`) unter Event-Typen die Wochenzeiten setzen und Tage schließen, an denen nichts buchbar sein soll. Standard beim ersten Anlegen: Mo–Fr 09:00–17:00. Ein zweites `make setup-daniel` überschreibt diese Zeiten nicht.
8. Gym-Check-Dauer bestätigen. 30 Minuten ist nur der Platzhalter. Im Admin ändern, nicht im Seed.

## Testbuchung

1. Link öffnen, zum Beispiel `$APP_BASE_URL/daniel/erstgespraech?utm_source=test&utm_medium=manual&utm_campaign=go-live`.
2. Einen freien Slot wählen und mit einer eigenen Gast-Adresse buchen.
3. Im Admin die Buchung öffnen. Der Kanal zeigt `test · manual · go-live`. Dieselbe Uhrzeit ein zweites Mal buchen muss fehlschlagen.
4. Mit gesetztem SMTP kommt eine Mail an den Gast und an `BOOKING_NOTIFY_EMAIL`, mit ICS-Anhang und Link auf `/api/public/bookings/<token>/ics`. Ohne SMTP bleibt die Buchung im Admin; der Mailtext steht im API-Log.
5. Die Testbuchung im Admin absagen.

`make seed` nicht gegen diese Datenbank ausführen. Mit `KALENDA_PRODUCTION=1` verweigert er.

Erstgespräch und Gym-Check bieten nach der Buchung Coaching One2One an, auf der Bestätigungsseite und in der Bestätigungsmail. Nach dem Termin geht keine Werbemail an den Gast. Im Admin, bei vergangenen Gratis-Terminen, steht „Folgeangebot anbieten“ mit kopierbarem Link. Eine Host-Mail dazu nur mit `FOLLOW_UP_HOST_MAIL=1`, einmal pro Termin. Unter Analytics zeigt „Gratis zu bezahlt“ die Zahl gesamt und je `utm_campaign`.

## Offen

- Erstgespräch: Der übernommene Calendly-Satz sagt „30-minütigen“, der Slot dauert 20 Minuten. Text im Admin kürzen, wenn der Satz so nicht bleiben soll.
- Gym-Check: Dauer von Daniel bestätigen.
- Google-Kalender im Admin ist ein lokaler Entwurf und kein Schritt für diesen Start. Doppelbuchungen sperrt die Datenbank.
- Stripe ist aus. Die Preise 80 € und 120 € sind nur Anzeige.
