# Firmen-Themes

Stand 2026-12-14. Daniel hat das Angebot so benannt: ein eigener Terminkalender auf dem Server der Firma, im Aussehen der Firma. Beides ist in der Dienstleistung enthalten.

Das ist die Arbeitslinie für Aufträge und fürs Zeigen. Es ist kein Preiszettel und kein Ersatz für das laufende Kit in `apps/web`.

## Was eine Firma bekommt

- Eine eigene Instanz. Self-Hosting pro Firma bleibt das Modell aus `docs/PLAN.md` (eigener Compose, eigene Domain, eigene Daten).
- Dazu ein Theme, das für diese Firma gebaut wird: Farben und Schrift. Die Ecken bleiben rund und gleich: Tage als Kreis, Knöpfe und Uhrzeiten als Pille, Karten mit 20px. Nicht ein Regler im Admin, sondern eine eigene Theme-Datei.

Die Buchung bleibt dieselbe: Katalog, Tag, Uhrzeit, Name, Bestätigung, Umbuchen oder Stornieren. Das Theme wechselt Farbe und Schrift, nicht die Schritte und nicht die Sätze. Die Seite nennt die Firma. Sie nennt nicht den Namen der Gestaltung.

## Wo es liegt

| Ort | Rolle |
| --- | --- |
| `frontend2/` | Arbeitsfläche. Hier werden Themes gebaut und gezeigt. Öffnen: `frontend2/index.html`, kein Build. |
| `frontend2/themes/_template.css` | Kopiervorlage für den nächsten Auftrag. Nicht eingebunden. |
| `frontend/` | Siegelstunde, eingefroren. Nicht mehr anfassen. |
| `apps/web` | Laufende App (`:3001`). Quiet Desk bleibt die normale Oberfläche auf `/`. |

Beispiel-Firmen, keine echten Klienten.

| Id | Richtung | Firma | Schrift |
| --- | --- | --- | --- |
| `siegelstunde` | Warmes Papier, dunkler Kopf, Tide `#164a56` nur für die Aktion | Studio Linde, Mara Lind, Wien | Fraunces + Figtree |
| `nordkante` | Kühles Grau, klare Kante | Büro Hartung, Lena Hartung, Wien | Syne + Outfit |
| `praxis` | Weiß, dunkler Kopf | Praxis Holm, Ida Holm, Graz | Newsreader + Public Sans |
| `werkstatt` | Warmes Papier, dunkler Kopf | Werkstatt Adler, Otto Adler, Linz | Barlow |

Ansehen im Dev-Server, neben Quiet Desk: `http://127.0.0.1:3001/frontend/` ist Siegelstunde, `http://127.0.0.1:3001/frontend2/#/themes` ist die Übersicht. Ein Branding direkt: `http://127.0.0.1:3001/frontend2/?theme=nordkante`, ebenso `praxis`, `werkstatt`, `siegelstunde`. Dieselbe Datei ohne Server: `frontend2/index.html#/themes`. Ohne Parameter gilt die letzte Wahl in diesem Browser (`sessionStorage`, Schlüssel `kalenda-theme`), sonst Siegelstunde. Der Produktionsbuild liefert die beiden Ordner nicht aus.

Die Slugs der Beispiel-Termine bleiben `erstgespraech`, `stunde`, `checkin`. Namen und Texte wechseln mit der Firma.

## Neues Theme

1. `frontend2/themes/_template.css` nach `frontend2/themes/<id>.css` kopieren. `thema` durch die Id ersetzen. Nur Kleinbuchstaben, Ziffern, Bindestrich.
2. Marke und Schrift setzen. Ecken nicht schärfen. Erfolg und Storno nicht anfassen. Die stehen in `frontend2/css/tokens.css` (`#1b5e45`, `#8d2f2f`) und gelten für jedes Theme.
3. Farben messen, nicht schätzen:

   ```bash
   python /home/alpha/.claude/skills/ui-design/scripts/color.py --pairs "#vore#/hinten"
   ```

   Text auf Papier, Blatt, Akzent und Einband mindestens 4.5:1. Steuerlinie und Akzent auf dem Blatt mindestens 3:1. Der Akzent liegt mehr als 20° von Erfolg und Storno weg. Fläche und Hover bleiben innerhalb 8° am Akzent.
4. Eintrag in `frontend2/themes/registry.js` mit derselben Id: Firma, Orte, Termine, Buchungen. Die Id steht direkt vor `label:`.
5. Stylesheet in `frontend2/index.html` einbinden, nach `css/kit.css`.
6. Prüfen und ansehen:

   ```bash
   node --test frontend2/kit.test.mjs
   ```

   Danach `?theme=<id>#/` und `#/themes` im Browser, Desktop und schmal.

Ein Theme darf Papier, Tinte, Einband, Akzent, Schriften, Schatten, Bund und Korn ändern. Die Ecken nicht: die stehen rund im Kit. Die Kit-Klassen in `css/kit.css` bleiben. Rohfarben gehören in die Theme-Datei, nicht ins Kit.

Favicon und `theme-color` in `index.html` bleiben Siegelstunde. Der Browser-Rand wechselt mit dem Theme nicht mit.

## Was das nicht ist

- Nicht das Quiet-Desk-Kit von `apps/web` und nicht `docs/DESIGN.md`. Die laufende Buchungsseite auf `/` bleibt dort, bis ein Theme bewusst in eine Instanz übernommen wird. `/frontend/` und `/frontend2/` sind nur der Dev-Server.
- Nicht Epic 6 (Logo, Primärfarbe, Texte, Powered-by auf der Live-App). Das ist Host-Branding in der App. Ein Firmen-Theme ist die gestaltete Fläche davor.
- Nicht an VitalOS gekoppelt. kalenda bleibt eigenständig.
