# kalenda frontend2 — Arbeitskopie

Arbeitskopie von `frontend/`. Dort bleibt Siegelstunde als erstes Theme stehen. Änderungen am Theme gehören hierher.

Eigene Fläche, solange `apps/web` von einem anderen Agenten belegt ist. Öffnen: `index.html` im Browser (kein Build). Klassische Skripte, kein Server nötig.

Richtung: ein gebundenes Terminbuch. Warmes Papier, dunkler Einband nur im Buchungsmoment, Tide `#164a56` nur für die Aktion und die Wahl. Schrift: Fraunces für den Moment, Figtree für die Fläche.

## Jobs

| Wer | Frage | Fläche | Primäraktion |
| --- | --- | --- | --- |
| Gast | Welchen Termin brauche ich? | `#/` | Zeit wählen |
| Gast | Wann? | `#/b/<slug>` | Tag, dann Uhrzeit |
| Gast | Wer bin ich? | dasselbe, nach der Uhrzeit | Termin festhalten |
| Gast | Ist der Termin fix? | Bestätigung | Termin verwalten |
| Gast | Umbuchen oder stornieren? | `#/t/aktuell`, Beispiel `#/t/demo` | Umbuchen |
| Host | Was steht an? | `#/app` | Link kopieren |
| Host | Welchen Termin biete ich an? | `#/app/typen` | Neu anlegen |
| Host | Welche Buchungen laufen? | `#/app/buchungen` | — Liste lesen |

Leer: `#/leer`. Baukasten: `#/kit`. Host-Demo: `#/login` (jede E-Mail, irgendein Passwort, nichts verlässt den Browser).

## Dateien

- `css/tokens.css` — einzige Rohwerte
- `css/kit.css` — Bausteine nur aus Tokens
- `js/data.js` — Beispielhost Studio Linde, keine echten Klienten
- `js/app.js` — Flächen, nur Kit-Klassen
- `favicon.svg` — Einband `#1c1714`, Tide `#164a56` (Spiegel der Tokens)
- `index.html` `theme-color` spiegelt `--color-paper`

Prüfung: `node --test frontend/kit.test.mjs` aus dem Repo-Root.

## Abweichungen

- Helles Set, eines. Kein OS-Dunkel.
- Einband ist Tuch, nicht die Akzentfarbe. Er markiert das Buch, keine Aktion.
- Ecken 10px an Steuerung, 20px am Blatt. Die alte 4px-Systemkante las sich wie ein Formular.
- Webfonts Fraunces und Figtree. Ohne sie bleibt die Seite bei der Systemschrift, und genau die wirkte wie Windows-Chrome.
- Bodenbreite 360px. Ein Monatsraster mit 44px-Zielen passt bei 320px nicht, ohne die Seite zu beschneiden.
- `@media` 800px und 640px stehen in `kit.css`, weil eine Media-Bedingung keine Custom Property liest.
- Grün ist Status (bestätigt), Rot ist Storno. Tide ist keines von beiden.
- Aktive Event-Typen tragen das Wort „Aktiv“ ohne Erfolgsfarbe. Grün auf jeder Zeile wäre die lauteste Farbe, obwohl nichts zu entscheiden ist.
