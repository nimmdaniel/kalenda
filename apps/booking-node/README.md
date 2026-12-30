# Buchungskern für Kalenda

Ordinatio ist der Kandidat für einen eigenen Kalenda-Buchungsdienst auf Node und PostgreSQL. Die Bibliothek bringt Buchungsregeln, Verfügbarkeiten und Terminverwaltung mit. HTTP-Handler, ein React-Widget und ein Dashboard sind eigene Einstiegspunkte im Paket. Kalendas bestehende React-Oberfläche könnte schrittweise an den Dienst angebunden werden. Für den Firmenbetrieb genügt eine Organisation pro Installation mit eigener Datenbank.

## Test auf einer leeren Datenbank

Der Test verwendet @ordinatio/scheduling 0.14.0 und Prisma 7.6.0. Er startet eine temporäre PostgreSQL-Instanz auf einem freien Loopback-Port mit zufälligem Passwort und beendet sie beim Verlassen. Die Buchungen verwenden Beispieldaten.

Voraussetzungen sind Node.js und npm, die PostgreSQL-Werkzeuge `initdb` und `pg_ctl` sowie Python 3 für Passwort und Port.

```bash
npm ci --workspaces=false --ignore-scripts --no-audit --no-fund
bash run-smoke.sh
```

Der Test prüft Slots in der Zeitzone Europe/Vienna, zwei gleichzeitige Buchungsversuche für denselben Slot sowie die Freigabe von Slots beim Umbuchen und Stornieren.

Ergebnis auf PostgreSQL 18.7: Alle 13 Migrationen liefen durch. Die Engine lieferte 11 Slots. Von zwei gleichzeitigen Buchungsversuchen wurde einer bestätigt und einer mit `SCHED_301` abgewiesen. Umbuchen und Stornieren gaben die jeweiligen Slots wieder frei.

Der HTTP-Test startet den mitgelieferten Ordinatio-Handler auf Loopback. Die Slotabfrage lieferte HTTP 200, die Gastbuchung HTTP 201 und der erneute Versuch HTTP 409. Die Mitarbeiterliste lieferte ohne gültigen Token HTTP 401 und mit dem temporären Testtoken HTTP 200. Die gebuchte Person war in der Liste enthalten.

## Buchung mit Kalendas React-Seite

Der Browser-Test verwendet den gebauten Kalenda-Stand `bd3cb42` aus dem Worktree `kalenda-same-origin`. Ein lokaler Adapter übersetzt die Kalenda-Endpunkte für Termintyp, freie Zeiten, Buchung und Abruf der Bestätigung. Er ist auf einen kostenlosen Testtermin mit Beispieldaten ausgelegt.

Einen bestehenden lokalen Build mit Anfragen an dieselbe Domain starten und seine Loopback-Adresse an den Test übergeben. Chromium muss installiert sein.

```bash
# Erstes Terminal im Verzeichnis der gebauten App
HOST=127.0.0.1 PORT=4189 node .output/server/index.mjs

# Zweites Terminal in ordinatio-spike
KALENDA_UI_ORIGIN=http://127.0.0.1:4189 bash run-smoke.sh
```

Chromium hat auf der Kalenda-Seite einen freien Slot gewählt, das Gastformular abgeschickt und „Termin bestätigt“ angezeigt. Der Test hat den Termin anschließend als `CONFIRMED` in PostgreSQL geprüft. Die Oberfläche zeigt ihren üblichen E-Mail-Hinweis. Der Browser-Test versendet keine E-Mail.

## Neon-Preview

Der Runner verwendet `~/.env/kalenda.env`, prüft den Neon-Zweig `preview/master` und verbindet sich ausschließlich mit der dafür angelegten Datenbank `kalenda_ordinatio_preview`. Er verwendet die direkte Verbindung und spielt dort die Ordinatio-Migrationen ein.

```bash
npm ci --workspaces=false --ignore-scripts --no-audit --no-fund
KALENDA_UI_ORIGIN=http://127.0.0.1:4189 python3 run-neon-preview.py
```

Der Chromium-Test verwendet einen Testprovider für die Google-HTTP-Aufrufe. Er prüft, dass ein über FreeBusy zurückgegebener Slot verschwindet, ein anderer Slot gebucht wird, das Kalenderereignis mit dem gespeicherten Beginn übereinstimmt und die Bestätigung an die feste Testadresse adressiert ist. Die Google-Endpunkte werden dabei von einer Testimplementierung beantwortet.

Für eine interaktive Preview mit laufendem lokalen Kalenda-Webbuild:

```bash
KALENDA_UI_ORIGIN=http://127.0.0.1:4189 PORT=4190 python3 run-neon-preview.py --serve
```

Die Buchungsseite ist dann unter `http://127.0.0.1:4190/b/erstgespraech` erreichbar. Der Server legt einen kostenlosen Termintyp mit einem buchbaren Tag drei Tage im Voraus an. Für die Abnahme mit Google können `KALENDA_GOOGLE_CLIENT_ID`, `KALENDA_GOOGLE_CLIENT_SECRET`, `KALENDA_GOOGLE_REFRESH_TOKEN`, `KALENDA_PREVIEW_CALENDAR_ID` und `KALENDA_PREVIEW_TEST_RECIPIENT` gesetzt werden. Der Kalender muss ein eigener Testkalender sein. Gmail sendet ausschließlich an die feste Testadresse. OAuth muss Zugriff auf FreeBusy, Ereignisse im Testkalender und Gmail-Versand erlauben. Ein durchgängiger Fehler- und Retry-Ablauf für externe Zustellung sowie die Abnahme mit Google-Konto stehen noch aus.

## Vercel-Preview

Diese Preview läuft als eigenes Vercel-Projekt. Die Buchungsseite und die Node-Funktion teilen sich dieselbe Origin. Die Cloud-Funktion bedient den kostenlosen Testtermin in Neon. Für diese Preview werden keine Google-Aufrufe oder E-Mails ausgelöst.

1. Den Kalenda-Webbuild mit `VITE_API_URL=/` und `VITE_KALENDA_DEMO=false` erstellen. Den Build lokal auf Loopback starten.
2. Mit `python3 run-neon-preview.py --seed` die Preview-Datenbank migrieren und den Testtermin anlegen.
3. Mit `bash stage-vercel-preview.sh <web/.output> <lokale-web-origin> <leeres-staging-verzeichnis>` die Vercel-Dateien bereitstellen.
4. Das Staging-Verzeichnis mit `kalenda-ordinatio-preview` verlinken. `KALENDA_PREVIEW_DATABASE_URL` als Preview-Secret für die dedizierte Neon-Datenbank setzen und `vercel deploy` ausführen.

## Was zur Integration gehört

- Die Engine dokumentiert Adapter für Zahlungen und Benachrichtigungen. Google-Kalender-Sync und Anmeldung liegen laut Paketdokumentation in der Host-Anwendung. Für Vercel- und Firmenbetrieb sind deshalb Kalenderanbindung und Authentifizierung separat abzunehmen. [npm-Paket und Adapter](https://www.npmjs.com/package/@ordinatio/scheduling)
- Offen sind Aktionen über den Gast-Verwaltungslink, die echte Anmeldung, Kalendersync, Teamverteilung, Stripe, Mail, Coach und EspoCRM.
- Für einen Wechsel braucht Kalenda ein Mapping für bestehende Buchungstypen, Termine und bereits verschickte Verwaltungslinks. Im Zielbetrieb sollte der Node-Dienst die Buchungsdaten und seine Prisma-Migrationen verantworten.

## Fertige Alternativen

| Kandidat | Eignung |
| --- | --- |
| Easy!Appointments | Fertige Lösung für Studios und Praxen mit Serviceauswahl, Mitarbeitenden, Kalender-Sync und REST-API. PHP und MySQL bedeuten eine eigenständige Anwendung. Als schneller Vergleich oder eigenständiges Angebot für klassische Terminbuchung geeignet. [Funktionen](https://easyappointments.org/features/) · [Repository](https://github.com/alextselegidis/easyappointments) |
| Cal.diy | Umfangreiche Solo-Buchungsapp mit dokumentiertem Stripe-Modul. Upstream empfiehlt die Community-Ausgabe für persönlichen Einsatz außerhalb der Produktion. Geeignet als Solo- und UX-Referenz. [Repository](https://github.com/calcom/cal.diy) · [Stripe-Modul](https://github.com/calcom/cal.diy/tree/main/packages/app-store/stripepayment) |

Die beiden fertigen Anwendungen wurden anhand der Upstream-Dokumentation bewertet.

## Gym-Check

```bash
npm ci --workspaces=false --ignore-scripts --no-audit --no-fund
bash run-smoke.sh --gym-check
python3 run-neon-preview.py --gym-check
```

Der lokale Test verwendet eine leere Datenbank und simulierte Google-Antworten. Die Vercel-Preview
verwendet `kalenda_ordinatio_preview` und leitet ihren Mailversand mit
`KALENDA_NODE_TEST_RECIPIENT` ausschließlich an die Testadresse. Die Buchungsseite bleibt unter
`/b/gym-check`. Tokens für neue Ordinatio-Buchungen beginnen mit `ord_`.

Für einen produktiven Wechsel muss der Node-Dienst über das Schema `ordinatio` derselben
PostgreSQL-Datenbank schreiben, auf der FastAPI seine Kalendersperre setzt. Er benötigt
Lesezugriff auf `public.booking` für bestehende Buchungen. Der gemeinsame Advisory Lock und
Google FreeBusy schützen buchungsartenübergreifend vor Kollisionen. Alte Tokens müssen im
Hauptprojekt bei FastAPI landen. Vor Umschaltung müssen die getrennte Prisma-Migration, die
gemeinsame Sperre in Neon, der Gastablauf in Vercel und der Inhaberzugriff geprüft werden.
