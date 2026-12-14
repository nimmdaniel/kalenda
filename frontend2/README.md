# kalenda frontend2 — Themes

Arbeitskopie von `frontend/`. Dort bleibt Siegelstunde als erstes Theme stehen und wird nicht mehr geändert. Neue Brandings gehören hierher.

Angebot, Stand 2026-12-14, noch keine Produktentscheidung in `PRODUCT.md`: ein eigener Terminkalender auf dem Server der Firma, im Aussehen der Firma. Beides ist in der Dienstleistung enthalten. Kommt ein Auftrag, wird aus `themes/_template.css` ein Theme gebaut. Die vier Themes hier zeigen die Spanne.

Öffnen: `index.html` im Browser (kein Build). Klassische Skripte, kein Server nötig. `?theme=nordkante` wählt das Branding, ebenso `praxis`, `werkstatt`, `siegelstunde`. Ohne Parameter gilt die letzte Wahl in diesem Browser, sonst Siegelstunde. Die Übersicht liegt auf `#/themes`.

Siegelstunde selbst: warmes Papier, dunkler Einband nur im Buchungsmoment, Tide `#164a56` nur für die Aktion und die Wahl. Schrift: Fraunces für den Moment, Figtree für die Fläche.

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
| Auftrag | Wie sieht die Firma aus? | `#/themes` | Ansehen |

Leer: `#/leer`. Baukasten: `#/kit`. Host-Demo: `#/login` (jede E-Mail, irgendein Passwort, nichts verlässt den Browser). Beispiel-Firmen, keine echten Klienten: Studio Linde, Büro Hartung, Praxis Holm, Werkstatt Adler.

## Dateien

- `css/tokens.css` — Rohwerte. Erfolg und Storno bleiben hier, für jedes Theme.
- `css/kit.css` — Bausteine nur aus Tokens
- `themes/_template.css` — Kopiervorlage, nicht eingebunden
- `themes/<id>.css` — überschreibt Marke, Schrift, Ecken, Einband, Korn. Selektor `:root[data-theme="<id>"]`
- `themes/registry.js` — Beispiel-Firma, Termine, Buchungen zu dieser Id
- `js/data.js` — Zeitzonen
- `js/app.js` — Flächen, nur Kit-Klassen
- `favicon.svg` — Einband `#1c1714`, Tide `#164a56` (Spiegel des Standard-Themes)
- `index.html` `theme-color` spiegelt `--color-paper` von Siegelstunde. Der Browser-Rand wechselt nicht mit dem Theme.

Prüfung: `node --test frontend2/kit.test.mjs` aus dem Repo-Root.

## Neues Theme

1. `themes/_template.css` nach `themes/<id>.css` kopieren und `thema` durch die Id ersetzen.
2. Farben mit `python /home/alpha/.claude/skills/ui-design/scripts/color.py` messen. Text mindestens 4.5:1, Steuerlinie auf dem Blatt mindestens 3:1. Akzent mehr als 20° von Erfolg und Storno, Fläche und Hover innerhalb 8° am Akzent.
3. Eintrag in `themes/registry.js` mit derselben Id, plus Link in `index.html`.
4. `node --test frontend2/kit.test.mjs`. Danach `?theme=<id>#/` und `#/themes` im Browser ansehen.

## Abweichungen

- Helles Set, eines. Kein OS-Dunkel.
- Einband ist Tuch, nicht die Akzentfarbe. Er markiert das Buch, keine Aktion.
- Ecken 10px an Steuerung, 20px am Blatt. Die alte 4px-Systemkante las sich wie ein Formular.
- Webfonts Fraunces und Figtree. Ohne sie bleibt die Seite bei der Systemschrift, und genau die wirkte wie Windows-Chrome.
- Bodenbreite 360px. Ein Monatsraster mit 44px-Zielen passt bei 320px nicht, ohne die Seite zu beschneiden.
- `@media` 800px und 640px stehen in `kit.css`, weil eine Media-Bedingung keine Custom Property liest. Die Theme-Liste wird ab 800px zweispaltig, aus demselben Grund.
- Grün ist Status (bestätigt), Rot ist Storno. Tide ist keines von beiden.
- Aktive Event-Typen tragen das Wort „Aktiv“ ohne Erfolgsfarbe. Grün auf jeder Zeile wäre die lauteste Farbe, obwohl nichts zu entscheiden ist.
