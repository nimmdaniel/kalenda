# kalenda design kit

**Creative North Star: "The Quiet Desk"** — ruhige Buchungsfläche, eine Aufgabe pro Schritt.

## Jobs map (Gast)

| Job (Gast-Worte) | Screen | Eine Frage | Primäraktion |
| --- | --- | --- | --- |
| Welchen Termin brauche ich? | `/` Event-Liste | Welcher Typ passt? | Typ öffnen |
| Wann passt es mir? | `/b/$slug` Schritt Tag | An welchem Tag? | Tag wählen |
| Zu welcher Uhrzeit? | `/b/$slug` Schritt Slot | Welche Uhrzeit? | Slot wählen |
| Wer bin ich für die Buchung? | `/b/$slug` Schritt Formular | Name und E-Mail? | Termin fixieren |
| Ist der Termin fix? | `/b/$slug` Bestätigung | Was muss ich behalten? | Termin verwalten |
| Ich muss verschieben oder absagen | `/t/$token` | Umbuchen oder stornieren? | Umbuchen / Stornieren |

## Jobs map (Admin, v1)

| Job (Admin-Worte) | Screen | Eine Frage | Primäraktion |
| --- | --- | --- | --- |
| Welchen Termin biete ich an? | `/admin` Event-Typen | Typ anlegen? | Anlegen und Link kopieren |
| Wie teile ich den Link? | Event-Typen-Liste | Welcher Link? | Link kopieren |

Buchungen, Analytics und Trainer bleiben vorerst Legacy-Tabs (nicht Kit).

## Direction

- Operate-Modus: Scanbarkeit und bekannte Calendly-Struktur (Tag → Slot → Formular → Bestätigung).
- Einspaltig, de-AT, flat by default.
- **Eine** Akzentfarbe: warmes Sand/Gold `#B8956C` (Hover `#9A7A55`). YAML-Altstand `#b8422e` ersetzt.
- Typografie: System-Sans (kein Webfont — DESIGN.md Do/Don't). Display und Body dieselbe Familie, nur Größe/Gewicht unterscheiden.
- Ecken, Owner 2026-12-14, Daniels Worte: „mir ist das runde lieber.“ (nach „calendly ist relativ rund und kalenda ist kantig as fuck“). Tage sind Kreise, Knöpfe und Uhrzeiten Pillen, Felder 12px, Karten 20px. Das gilt für Quiet Desk auf `/` und für jedes Firmen-Theme. Ein Theme schärft das nicht wieder an. Owner 2026-12-15: „Die runden Ecken gelten ab jetzt auch für alle künftigen Epics, statt 4 und 8 Pixel.“ Der 8px-App-Default aus den ui-design-Owner-Prefs und die alte 4px-Vorgabe gelten hier nicht.
- Spalten, Owner 2026-12-15: „calendly hat links eine nav spalte und rechts eine für einstellungen.“ Host-Shell ab 768px: Navigation links, Inhalt rechts. Einstellungen: Abschnitte links, die Seite rechts. Öffentliche Buchung bleibt Details links, Monat und Uhrzeiten rechts.

## Theme

**Light-first (Calendly).** Default und Produkt-UI sind hell. `data-theme="light"` am `<html>` (Root). Dark nur explizit (`data-theme="dark"`, z. B. Embed `?theme=dark`). OS-Dark darf die Tokens **nicht** umschalten — Media-Query hält hell, außer `[data-theme=dark]`.

Nacht-Set: Grund `#121212`, Tinte `#f8fafc`, Akzent `#c4a574`. Tailwind `dark:` ist an `data-theme="dark"` gebunden (`index.css`).

## Files

- `tokens.css` — einzige Rohwerte
- `kit.css` — Primitives nur aus Tokens
- Screens und Komponenten importieren Tokens/Kit und nutzen Klassen/`kalenda-*`, keine Hex-Literale in JSX

## Departures from method

- System-Sans statt eigener Display-Face: bewusste Ladezeit-Entscheidung der Buchungsseite (DESIGN.md).
