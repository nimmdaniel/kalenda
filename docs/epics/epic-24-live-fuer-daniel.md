# Epic 24: Kalenda live für Daniel

Parent. Kalenda ersetzt Daniels Calendly für seine eigenen Termine. Stabilität und ein kurzer Produktionsweg gehen vor neuen Features.

GitHub-Issues ließen sich in diesem Lauf nicht anlegen (Schreibzugriff auf Issues ist hier gesperrt). Dieses Dokument ist die Issue-Liste. Jeder Punkt hat Ziel, Dateien, Änderung, Fertig wenn, Nicht anfassen, Abhängigkeiten.

Basis: `cursor/epic-23-demo-dx`, dazu konfliktfrei `cursor/epic-21-quiet-desk-flow` und `cursor/quiet-desk-admin-rest`, danach `origin/master` (Deploy, Impressum, Host-Branding). Konflikte in Quiet-Desk-Flächen zugunsten der bestehenden Fläche gelöst.

## 24.1 Produktionsweg

- [x] Ziel: Daniel kann Web und API deployen, ohne dass jemand Accounts oder Secrets anlegt.
- Dateien: `docs/DEPLOY.md`, `.env.example`, `apps/web/.env.example`
- Änderung: Nummerierte Schritte. Web und API über das vorhandene `vercel.json` (Vercel Services), Postgres über `DATABASE_URL` (Neon oder der Vercel-Postgres-Anbieter). Self-Host mit `compose.selfhost.yml` als zweite, fertige Variante. Health: `GET /api/health/live` und `GET /api/health/ready`.
- Fertig wenn: `docs/DEPLOY.md` die Schritte nennt und `.env.example` die nötigen Namen ohne Werte enthält.
- Nicht anfassen: Radius-Tokens, `.kalenda-rdp-day`, Navigation links / Einstellungen rechts, Quiet-Desk-Farben, Stripe-Ausbau.
- Abhängigkeiten: keine.

## 24.2 Migration ohne Demo-Seed

- [x] Ziel: Ein Befehl spielt Alembic gegen `DATABASE_URL`. Produktion bekommt keine Demo-Daten.
- Dateien: `Makefile`, `packages/py/env/src/env/demo.py`, `apps/api/src/api/seed.py`
- Änderung: `make migrate-prod` führt `alembic upgrade heads` aus (dieses Repo kann mehrere Alembic-Heads haben). `make seed` bricht ab, wenn `KALENDA_PRODUCTION` wahr ist.
- Fertig wenn: Das Ziel existiert und der Demo-Seed in Produktion verweigert.
- Nicht anfassen: wie 24.1. Demo-Seed selbst bleibt für die lokale Demo.
- Abhängigkeiten: 24.1.

## 24.3 Host-Profil und vier Terminarten

- [x] Ziel: `make setup-daniel` legt Daniel und vier Terminarten idempotent an, getrennt vom Demo-Seed. Preise sind nur Anzeige.
- Dateien: `apps/api/src/api/setup_daniel.py`, `Makefile`, `apps/api/src/api/routers/api/booking/bookings.py`
- Änderung: Host Daniel Nimmrichter, Untertitel Präventiver Vitaltrainer, Zeitzone Europe/Vienna, UI Deutsch. Terminarten `erstgespraech` (20 Min, kostenlos, Zoom/Google Meet/Telefon), `gym-check` (30 Min Platzhalter, kostenlos), `coaching-one2one` (40 Min, 80 €), `personal-training` (60 Min, 120 €). Beschreibungen nur dort wörtlich aus Calendly, wo Dauer und Preis passen: Erstgespräch aus „Digitales Erstgespräch (Advent)“, Gym-Check aus „gratis Kennenlernen“. Die 25-€- und die geheime Fire-Vorlage passen nicht auf 80 € / 120 € und bleiben draußen. Zweiter Lauf überschreibt keine Wochenzeiten, schreibt die Texte aber neu. Ohne Stripe bleibt ein Preis eine Anzeige und blockiert die Buchung nicht.
- Fertig wenn: Zweimaliges Ausführen legt keine Duplikate an.
- Nicht anfassen: wie 24.1. Keine Ortsnamen, kein Satzanfang „Ich bin Daniel Nimmrichter…“, kein „HIT-zertifiziert“, kein WhatsApp.
- Abhängigkeiten: 24.2.

## 24.4 Buchungslinks und UTM

- [x] Ziel: Stabile Links `/daniel/erstgespraech`, `/daniel/gym-check`, `/daniel/coaching-one2one`, `/daniel/personal-training`. `utm_source`, `utm_medium`, `utm_campaign` bleiben an der Buchung und sind im Admin sichtbar.
- Dateien: `apps/web/src/routes/daniel.$slug.tsx`, `apps/web/src/admin/defaults.ts`, `apps/web/src/booking/bookingSearch.ts`, `apps/web/src/booking/BookingFlow.tsx`, Admin-Buchungsliste und -detail, Katalog-Links.
- Änderung: Neue Route neben `/b/$slug` (alte Links bleiben). UTM-Parameter überstehen den Router und landen weiter in `booking.answers`.
- Fertig wenn: Kopier-Links im Admin die `/daniel/…`-Pfade zeigen und die drei UTM-Felder im Buchungsdetail stehen.
- Nicht anfassen: wie 24.1.
- Abhängigkeiten: 24.3 für die Slugs. Die Route funktioniert auch ohne den Seed.

## 24.5 Bestätigungsmail und ICS

- [x] Ziel: Gast und Host bekommen eine Mail. ICS hängt an der SMTP-Mail und ist verlinkt. Ohne SMTP bleibt die Buchung gültig, der Host sieht alle Daten im Admin, das Log enthält den Mailtext.
- Dateien: `apps/api/src/api/mail.py`, `apps/api/src/api/routers/api/booking/bookings.py`
- Änderung: SMTP-Anhang `text/calendar`. Host-Text mit Name, E-Mail, Telefon, Terminart, Zeit, Notizen, UTM, Verwaltungs- und ICS-Link. Empfänger ist `BOOKING_NOTIFY_EMAIL`, sonst die Trainer-Mail.
- Fertig wenn: Der Versand die Buchung nicht abbricht und der ICS-Link auf `/api/public/bookings/{token}/ics` zeigt.
- Nicht anfassen: wie 24.1. Stripe-Zahlungsmails bleiben, werden aber nicht ausgebaut.
- Abhängigkeiten: 24.3 für den Host-Empfänger. Der Code läuft auch davor.

## 24.6 Wochenzeiten, blockierte Tage, keine Doppelbuchung

- [x] Ziel: Daniel pflegt Wochenfenster und blockierte Tage im Admin. Dieselbe Zeit kann nicht zweimal bestätigt werden. Google-Kalender bleibt unangetastet, weil die Admin-Verbindung ein lokaler Stub ist.
- Dateien: `packages/py/db/src/db/models/booking.py`, Migration `0012_date_overrides.py`, `apps/api/src/api/availability_windows.py`, Availability-Router, Buchungs-Router, Admin-Event-Type-API, `AvailabilityEditor.tsx`, `apps/api/src/api/calendar.py`
- Änderung: `date_overrides` auf der Terminart (`closed` oder `custom`). Slotliste und Buchung prüfen sie. Fehlt das Kalender-Programm (`calcurse`/`gog`), zählt die Datenbank. Ein vorhandenes Kalenderprogramm blockiert weiter.
- Fertig wenn: Ein geschlossener Tag liefert keine Slots und eine überlappende Buchung bleibt 409.
- Nicht anfassen: Quiet-Desk-Farben und -Zustände, Radius, Google-Kalender-Code außer der Fehlermeldung, wenn das Programm fehlt.
- Abhängigkeiten: 24.2 (Migration).

## 24.7 Go-live-Checkliste

- [x] Ziel: Eine kurze deutsche Liste, was Daniel einmal tut und wie er eine Testbuchung macht.
- Dateien: `docs/GO-LIVE-DANIEL.md`
- Änderung: Accounts, Domain, Variablen, Befehle, Testbuchung, offene Punkte (Gym-Check-Dauer, Google-Kalender).
- Fertig wenn: Die Datei existiert und auf `DEPLOY.md` zeigt.
- Nicht anfassen: wie 24.1.
- Abhängigkeiten: 24.1–24.6.

## 24.8 Folgeangebot nach einer Gratis-Buchung

- [x] Ziel: Nach einem kostenlosen Termin sieht der Gast auf der Bestätigungsseite und in der Bestätigungsmail ein ruhiges Folgeangebot mit einem Buchungslink.
- Dateien: `event_type.follow_up_slug`, Migration `0013`, öffentliche Event-Type-Antwort, `setup_daniel.py`, Bestätigungsseite, `mail.py`.
- Änderung: Optionales Feld, das auf eine andere Terminart zeigt. Erstgespräch und Gym-Check zeigen auf Coaching One2One. Eine Primäraktion, Quiet Desk, kein Werbetext.
- Fertig wenn: Beide Gratis-Termine den Link `/daniel/coaching-one2one` anbieten. Bezahlte Termine bleiben ohne Hinweis.
- Nicht anfassen: Radius, `.kalenda-rdp-day`, Navigation, Quiet-Desk-Farben. Keine Mail an den Gast nach dem Termin.
- Abhängigkeiten: 24.3, 24.4, 24.5.

## 24.9 Erinnerung im Admin und Conversion

- [x] Ziel: Nach einem vergangenen Gratis-Termin erinnert Kalenda den Host, das Folgeangebot anzubieten. Eine Kennzahl zählt, wie viele Gratis-Termine derselben E-Mail später zu einer bezahlten Buchung wurden, gesamt und je `utm_campaign`.
- Dateien: Admin-Buchungsliste, `mail.py`, `analytics.py`, Analytics-Panel.
- Änderung: Hinweis „Folgeangebot anbieten“ mit kopierbarem Link. Host-Mail nur wenn `FOLLOW_UP_HOST_MAIL` an ist, einmal pro Buchung, nie an den Gast. Kennzahl im Admin.
- Fertig wenn: Vergangene Gratis-Termine den Hinweis zeigen und die Kennzahl Kampagnen trennt.
- Nicht anfassen: wie 24.8. Keine automatische Werbemail an Gäste.
- Abhängigkeiten: 24.8.
