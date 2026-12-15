Wer an Epic 20 oder späteren Epics arbeitet, liest zuerst diese Datei.

Verbindliche Quiet-Desk-Ergänzung zu GitHub Epic 20 ([#241](https://github.com/nimmdaniel/kalenda/issues/241), Sub-Issues [#242](https://github.com/nimmdaniel/kalenda/issues/242)–[#249](https://github.com/nimmdaniel/kalenda/issues/249)). Issue-Texte ließen sich nicht ändern (403). Diese Datei ersetzt widersprechende Stellen in #241–#249. Die umgesetzte Sprache steht in `docs/DESIGN.md`.

# Epic 20 – Ergänzung Design-System (verbindlich, ersetzt widersprechende Stellen in #241–#249)

Die Ergänzungen gelten zusätzlich zu den bisherigen Quiet-Desk-Tokens.

## Regeln

### 1. Interaktions-Zustände

Default flach, 1px Border, kein Schatten (bestehende `--shadow-card` entfernen). Hover: leichte Border-Verdunkelung oder dezenter Hintergrund (muted `#f5f5f4`). Focus: outline 2px solid `var(--color-primary)`, outline-offset 2px, immer sichtbar (`focus-visible`). Selected/Active: Primary-Hintergrund, nur ein Element pro Screen. Disabled: opacity 0.5, nicht klickbar. Error: Danger-Text plus Danger-Border plus Fehlermeldung als Text, nie nur Farbe.

### 2. Datum-Schritt

Das ersetzt die bisherige Vorgabe „14-Tage-Chips statt Monatsraster“. Ein Monatskalender ist erlaubt. Verfügbare Tage sind sofort erkennbar als sand-gefüllte Kreise (`#B8956C`), mindestens 44×44px. Kontrast-Entscheidung: Weiß auf `#B8956C` hat nur ca. 2,8:1 und fällt durch, deshalb haben die Ziffern auf Sand die Farbe `#0a0a0a` (ca. 7,5:1). Der gewählte Tag bekommt zusätzlich einen 2px-Ring in `#0a0a0a` mit Abstand und fette Ziffer, plus `aria-pressed`/`aria-selected`. Nicht verfügbare Tage sind ausgegraut (muted-foreground `#737373`, ohne Füllung), disabled und nicht fokussierbar oder klickbar. Keine hellbeigen Markierungen mehr. Tastaturbedienung mit Pfeiltasten, Monatswechsel-Buttons ebenfalls ≥44px.

### 3. Admin-Event-Type-Karte (`/app/event-types`)

Grid-Gap 0.75rem (12px). Die Primär-Aktion in Sand/Gold, nur eine pro Karte. Sekundäre Aktionen (z. B. „Link kopieren“, Bearbeiten) als Ghost/Text-Button, nicht sandfarben. Der aktive Filter ist neutral (z. B. nav-active-bg `#f7f3ee` mit foreground-Text oder Border), nicht sand. Status-Badge klein rechts oben (aktiv: `#15803d` auf `#f0fdf4`, Label-Größe 0.75rem). `#16a34a` auf diesem Grund liegt bei 3.15:1 und gilt nicht. Hover der Karte: sehr dezenter Hintergrund, kein Schatten, keine Bewegung.

### 4. Spacing-Skala

Verbindlich als Tokens in `apps/web/src/design/tokens.css`: `--space-1: 4px`; `--space-2: 8px`; `--space-3: 12px`; `--space-4: 16px`; `--space-6: 24px`; `--space-8: 32px`. Keine freien px-Abstände mehr in den betroffenen Komponenten.

### 5. Motion

Nur `transition` 150ms ease für `background-color`, `border-color`, `color`. Kein Scale, Slide, Bounce. `@media (prefers-reduced-motion: reduce)` schaltet Transitions ab.

### 6. Accessibility

Touch-Targets ≥44px, Focus immer sichtbar, Fehlermeldungen als Text, Kontrast prüfen (AA 4.5:1 für Text). Akzeptanzkriterium: Kontrast der Tokens dokumentiert, Lighthouse/axe ohne Kontrastfehler auf `/b/$slug` und `/app/event-types`.

## Geklärte Entscheidungen

Viele sandgefüllte freie Tage im Kalender sind die erlaubte Ausnahme von „ein Primary pro Screen“. Der gewählte Tag unterscheidet sich durch Ring und fette Ziffer, nicht dadurch, dass er als einziger Sand trägt.

Admin-Seitenpadding bleibt 24px, wenn `--space-6` auf 24px fällt. Heute ist `--page-pad` an `--space-6` gebunden, und `--space-6` ist 2rem (32px). Nach der Umstellung ist 24px der Seitenrand. Das ist gewollt und entspricht `--admin-page-padding` 1.5rem aus #241.

Disabled wird 0.5 statt 0.35. `scale(0.96)` und Transitions auf `box-shadow`/`transform` fallen weg. `prefers-reduced-motion` schaltet alle Transitions ab, nicht nur Pulse und Spin.

## Zuordnung zu #241–#249

| Issue | Was die Ergänzung dort ersetzt oder festzieht |
|---|---|
| [#241](https://github.com/nimmdaniel/kalenda/issues/241) | Alle sechs Regeln gelten für das Epic. Chip-Leiste, weiße Ziffer auf Sand und „eine Sand-Fläche auf dem ganzen Screen“ sind überholt. |
| [#242](https://github.com/nimmdaniel/kalenda/issues/242) (20.1) | Tokens, Spacing, Motion, Interaktions-Tokens, `--shadow-card` entfernen, Kontrast belegen. `docs/DESIGN.md` übernimmt diese ganze Ergänzung. |
| [#243](https://github.com/nimmdaniel/kalenda/issues/243) (20.2) | Die 14-Tage-Chips entfallen. Monatskalender bleibt. Freie Tage sind sandgefüllte Kreise, Ziffer `#0a0a0a`, gewählter Tag mit 2px-Ring `#0a0a0a` und fetter Ziffer. |
| [#244](https://github.com/nimmdaniel/kalenda/issues/244) (20.3) | „Anderes Datum wählen“ ist nicht mehr die Datum-Fläche. Falls ein Picker bleibt, dieselben Kreise. Der Auslöser bleibt ein neutraler Text-Link. |
| [#245](https://github.com/nimmdaniel/kalenda/issues/245) (20.4) | Zustände am Monat in `BookingFlow.tsx`: Kreis-Skeleton, Fehler als Text plus Danger-Border, Focus-Ring, Pfeiltasten. |
| [#246](https://github.com/nimmdaniel/kalenda/issues/246) (20.5) | Gap 12px, Badge rechts oben in 0.75rem, Hover nur `--color-muted`, kein Schatten, keine Bewegung. |
| [#247](https://github.com/nimmdaniel/kalenda/issues/247) (20.6) | Ersetzt „keine Sand-Aktion auf der Karte“: genau eine Sand-Aktion pro Karte. Link kopieren und Bearbeiten sind Ghost. Kopier-Feedback ist ein Toast. |
| [#248](https://github.com/nimmdaniel/kalenda/issues/248) (20.7) | Aktiver Filter ist `--color-nav-active-bg` `#f7f3ee`, nicht sand. |
| [#249](https://github.com/nimmdaniel/kalenda/issues/249) (20.8) | Lighthouse/axe ohne Kontrastfehler auf `/b/$slug` und `/app/event-types`. Navigation nicht sand. |

## Konflikte mit dem Ist-Stand

Stand nach `origin/master` (Commits „style: Epic 20.1 Quiet Desk design tokens and DESIGN.md“, „Epic 15/20: day chips, shadcn flow, public video_link“ und „Epic 15.7/20.3: calendar export, other date picker“). Die Ergänzung gewinnt gegenüber dem Chip-Commit.

### 14-Tage-Chips müssen wieder zum Monatskalender

Der Commit um 15:10 hat den Monat im öffentlichen Datum-Schritt durch eine 14-Tage-Leiste ersetzt. Das ist zurückzunehmen. Der Datum-Schritt ist wieder ein Monatskalender mit sandgefüllten Kreisen ≥44px und Ziffer `#0a0a0a`. Betroffen:

- `apps/web/src/booking/BookingFlow.tsx` rendert `DayChipStrip` im Datum-Schritt (Route `apps/web/src/routes/b.$slug.tsx`).
- `apps/web/src/booking/DayChipStrip.tsx` ist die Leiste (14 Tage, Wisch, Desktop-Pfeile).
- `apps/web/src/design/kit.css` ab `.kalenda-day-chip` stylt die Chips. Der gewählte Chip ist Sand mit weißer Schrift (`--color-primary-foreground`), freie Tage haben nur einen Sand-Rand und einen Punkt, gedämpfte Tage liegen bei opacity 0.65.
- `apps/web/src/booking/OtherDatePicker.tsx` öffnet `MonthCalendar` nur als zweiten Picker („anderes Datum“). Das Gitter ist nicht die Hauptfläche.
- `apps/web/src/booking/MonthCalendar.tsx` und `apps/web/src/components/ui/calendar.tsx` bleiben die Bausteine für den Monat. In `kit.css` haben freie Tage weiter die hellbeige `color-mix`-Füllung, der gewählte Tag weiße Schrift, `:active` setzt `transform: scale(0.96)`, und die Transition animiert `box-shadow` und `transform`.

### Tokens aus Epic 20.1 gegen diese Ergänzung

In `apps/web/src/design/tokens.css` stimmen die Quiet-Desk-Farben, Radien `--radius-sm`/`--radius-md`, `--text-page-title`, `--text-label` 0.75rem, `--admin-card-gap` und `--admin-page-padding` 1.5rem. Offen:

- `--shadow-card` und `--shadow-hover` sind weiter definiert (auch im Dark-Block) und in `kit.css` auf Panels und Karten gelegt. Es gibt zusätzlich `--shadow-rest: none`, das die Schatten nicht ersetzt.
- `--space-1` bis `--space-4` sind 4/8/12/16px. `--space-6` ist weiter 2rem (32px), `--space-8` ist 3rem (48px), `--space-5` ist 1.5rem. `--page-pad` hängt an `--space-6`. Die Ergänzung setzt `--space-6` auf 24px und `--space-8` auf 32px. Das Admin-Seitenpadding bleibt dabei 24px.
- Motion ist `--duration-fast: 120ms` und `--duration-med: 200ms` mit Cubic-Bezier, nicht 150ms ease. `apps/web/src/index.css` schaltet bei `prefers-reduced-motion` nur `.animate-pulse` und `.animate-spin` ab, nicht alle Transitions.
- `--font-sans` enthält noch `-apple-system` und `Segoe UI`.
- Disabled: `.kalenda-btn:disabled` ist opacity 0.5. Tagesflächen in `kit.css` (Chips und `.kalenda-rdp-disabled`) bleiben bei 0.35 bzw. 0.65. Die Ergänzung setzt Disabled auf 0.5.

Auf `/app/event-types` (`apps/web/src/app/event-types/EventTypesPage.tsx`) sind „Neu anlegen“ und „Link kopieren“ beide sand (`kalenda-btn-primary`). Der aktive Statusfilter ist ebenfalls sand. Der aktive Nav-Punkt (`.kalenda-nav-link-active` in `kit.css`, gesetzt in `apps/web/src/app/AppShell.tsx`) hat einen Sand-Rand plus Selection-Wash, nicht nur `#f7f3ee`.

`docs/DESIGN.md` auf diesem Branch ist die geltende Vorgabe. Die Umsetzung und die offenen Punkte stehen im Review #249 unten. Der Abschnitt „Konflikte mit dem Ist-Stand“ beschreibt den Stand vor dieser Umsetzung.

## Review #249 (Code, ohne Lighthouse/axe)

Geprüft am Stand des Branches `cursor/epic-20-quiet-desk-umsetzung`. Kein Lighthouse- und kein axe-Lauf. Kontrast ist aus den Hex-Werten gerechnet, nicht mit einem Checker gemessen.

### Auf den beiden Flächen eingehalten

- Freie Tage: `#0a0a0a` auf `#B8956C`, rechnerisch etwa 7:1. Kein Weiß auf Sand in der Ziffer. Gewählter Tag: 2px-Ring `#0a0a0a` mit 2px Abstand, Schriftgewicht 700.
- Nicht verfügbare Tage: `#737373` auf Weiß, rechnerisch etwa 4,7:1, ohne Füllung, `disabled`, `pointer-events: none`. Opacity bleibt 1, sonst fiele die Ziffer unter 4,5:1.
- Tages- und Monatswechsel-Buttons: `--hit-min` 2.75rem (44px). Nav-Links ebenfalls `min-height: 2.75rem`. Buttons über `.kalenda-btn` mindestens 2.75rem.
- Focus: `outline: 2px solid var(--color-primary)` und `outline-offset: 2px`.
- Keine `color-mix`-Füllung mehr auf Tageszellen. Kein `scale`. Transition nur `background-color`, `border-color`, `color`. `prefers-reduced-motion` setzt `transition: none` auf alle Elemente.
- Event-Typ-Karte: Gap `--admin-card-gap` 12px, Hover nur `#f5f5f4`, eine Sand-Aktion (`Öffnen`), Kopieren und Bearbeiten Ghost, Toast „Link kopiert“. Badge aktiv auf dem Branch `#16a34a` auf `#f0fdf4` in `--text-label` 0.75rem, rechts oben. Filter und aktiver Nav-Punkt `#f7f3ee`, ohne Sand-Rand.
- Host-Initialen auf der Buchungsseite standen bei 0.95rem in Weiß auf Sand. Schriftgröße ist auf 1rem bei Gewicht 600 gesetzt, damit die erlaubte Schwelle für Weiß auf Sand gilt.

### Offen

- Lighthouse und axe auf `/b/$slug` und `/app/event-types` sind nicht gelaufen. Das Akzeptanzkriterium „ohne Kontrastfehler“ ist damit nicht belegt.
- Status-Badge aktiv: `#16a34a` auf `#f0fdf4` liegt bei 3.15:1. Bei 0.75rem liegt das unter AA 4.5:1. Der lokale Mix setzt dafür `#15803d` (gemessen 4.79:1 auf `#f0fdf4`, 5.02:1 auf Weiß).
- Fehlertext `#dc2626` auf `#fef2f2` (bestehende Klasse `.kalenda-error`) liegt grob an der 4,5:1-Grenze. Nicht mit einem Tool geprüft, nicht geändert.
- Pfeiltasten im Monat kommen von `react-day-picker`. Die Bibliothek war in dieser Umgebung nicht installiert, das Skippen gesperrter Tage ist nicht ausgeführt worden.
- Der Scope-Filter (Meine/Alle) auf `/app/event-types` bleibt sand. `ScopeFilter` hängt auch an Buchungen und Connections und wurde nicht umgebaut.
- Suche und Statusfilter stehen nicht in der URL. Ein Search-Schema hätte den generierten Route-Tree gebraucht. „Filter zurücksetzen“ leert nur den lokalen State.
- `prefers-reduced-motion` schaltet Transitions ab, plus `.animate-pulse` und `.animate-spin`. Andere Keyframes, zum Beispiel `kalenda-shimmer`, laufen weiter.
- Andere Flächen nutzen `.kalenda-day[aria-pressed]` weiter mit weißer Schrift. Betrifft nicht den Datum-Schritt und nicht die Event-Typ-Liste.
- Der Event-Typ-Editor auf derselben Seite ist nicht neu gestaltet. Das alte Monatsraster `.kalenda-cal-cell` ist nachgezogen, hat aber keinen Render-Pfad mehr.

## Lokaler Mix 2026-12-15

`origin/cursor/epic-20-quiet-desk-umsetzung` ist in `master` gemischt. Dabei gilt:

- Ecken bleiben rund für dieses und jedes spätere Epic: Felder 12px, Karten 20px, Knöpfe und Slots Pille, Tage Kreis. Nicht 4px und nicht 8px.
- `.kalenda-rdp-day` bleibt `display: table-cell`. `display: flex` auf dieser Zelle legt den Monat in eine Spalte.
- Ab 768px bleibt die Navigation links, die Einstellungen rechts (Abschnitte, dann die Seite).
- Die Karte zeigt „kostenlos“, wenn kein Preis gesetzt ist. Die öffentliche Buchung lässt einen fehlenden Preis weg (Epic 16).
