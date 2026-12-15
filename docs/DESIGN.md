Wer an Epic 20 oder späteren Epics arbeitet, liest zuerst diese Datei.

Die verbindliche Ergänzung zu Epic 20 steht in `docs/epics/epic-20-ergaenzung.md`. Sie ersetzt widersprechende Stellen in GitHub #241–#249, auch den Commit, der den Datum-Schritt auf 14-Tage-Chips umgestellt hat. Tokens im Code liegen in `apps/web/src/design/tokens.css` und `apps/web/src/design/kit.css` und sind dieser Datei bei Spacing, Schatten und Motion noch hinterher.

# Kalenda Design — The Quiet Desk

Ruhige, aufgeräumte Fläche. Öffentlich eine Aufgabe pro Zustand. Flat by default. Genau eine Akzentfarbe pro Screen, mit der unten genannten Ausnahme im Kalender. Deutsch (de-AT). System-Sans, keine Webfonts. Mobile-first. Admin ist dichter und bleibt flach, mit demselben Akzent.

Legacy-Name `--color-accent` zeigt auf `--color-primary`, damit bestehendes Kit nicht bricht. shadcn-Namen (`--background`, `--foreground`, `--primary`, …) zeigen auf dieselben Werte. Tailwind liest sie über `@theme` in `apps/web/src/index.css`.

## Tokens

| Token | Wert |
|---|---|
| `--color-primary` | `#B8956C` |
| `--color-primary-hover` | `#9A7A55` |
| `--color-primary-foreground` | `#ffffff` nur für Primär-Buttons mit Schrift ≥ 16px und Gewicht 600, nicht für Kalenderziffern |
| `--color-background` | `#ffffff` |
| `--color-foreground` | `#0a0a0a` |
| `--color-muted` | `#f5f5f4` |
| `--color-muted-foreground` | `#737373` |
| `--color-border` | `#e5e5e5` |
| `--color-danger` | `#dc2626` |
| `--color-status-active` | `#16a34a` |
| `--color-status-active-bg` | `#f0fdf4` |
| `--color-nav-active-bg` | `#f7f3ee` |
| `--font-sans` | `ui-sans-serif, system-ui, sans-serif` |
| `--text-display` | 1.875rem / 600 |
| `--text-page-title` | 1.5rem (Admin) |
| `--text-section-title` | 1.125rem |
| `--text-body` | 1rem / 400 |
| `--text-meta` | 0.875rem |
| `--text-label` | 0.75rem |
| `--radius-sm` | 0.25rem (Buttons, Inputs, Chips) |
| `--radius-md` | 0.5rem (Cards) |
| `--space-1` … `--space-4` | 4px, 8px, 12px, 16px |
| `--space-6` | 24px |
| `--space-8` | 32px |
| `--admin-card-gap` | 0.75rem (12px) |
| `--admin-page-padding` | 24px. Wenn `--space-6` auf 24px fällt, bleibt das Admin-Seitenpadding 24px |

Schatten im Ruhezustand gibt es nicht. `--shadow-card` entfällt. Kein Radius 10px, keine Slate-Farben (`#0F172A`, `#475569`, `#E2E8F0`, `#F8F9FA`).

Dark Mode wird nicht ausgeliefert. Ein vorbereiteter Token-Block darf existieren. Kein OS-Auto-Dark. „Powered by“ bleibt klein und über `showPoweredBy` schaltbar.

## Kontrast

Weiß auf `#B8956C` hat nur ca. 2,8:1 und ist für Text nicht erlaubt. `#0a0a0a` auf `#B8956C` hat ca. 7,5:1 und ist die Ziffernfarbe auf sandgefüllten Tagen. Primär-Buttons dürfen weiße Schrift nur mit mindestens 16px und Gewicht 600 setzen. Sand-Text auf Weiß nur ab 18px/600 oder als Dekor. Fließtext `#0a0a0a` auf Weiß und Muted `#737373` auf Weiß erfüllen AA 4.5:1. Lighthouse und axe auf `/b/$slug` und `/app/event-types` ohne Kontrastfehler.

## Interaktion

Default ist flach, mit 1px Border und ohne Schatten. Hover verdunkelt den Rand leicht oder legt `--color-muted` (`#f5f5f4`) darunter. Focus ist immer sichtbar: `outline: 2px solid var(--color-primary)` und `outline-offset: 2px` auf `:focus-visible`. Disabled ist `opacity: 0.5` und nicht klickbar. Fehler zeigen Danger-Text, Danger-Border und eine Fehlermeldung als Text. Nie nur Farbe.

**A11y & Abnahme (Epic 15):** Live-Region bei Schrittwechsel, Fokus auf Schritt-Titel, Chip-Pfeiltasten — Checkliste und Lighthouse in [`EPIC15-ABNAHME.md`](EPIC15-ABNAHME.md).

Selected/Active nutzt den Primary-Hintergrund für genau ein Element pro Screen. Ausnahme: im Datum-Kalender sind alle freien Tage sandgefüllte Kreise. Der gewählte Tag unterscheidet sich durch einen 2px-Ring in `#0a0a0a` mit Abstand und durch eine fette Ziffer, plus `aria-pressed` oder `aria-selected`.

Motion ist nur `transition` 150ms ease auf `background-color`, `border-color` und `color`. Kein Scale, kein Slide, kein Bounce. `@media (prefers-reduced-motion: reduce)` schaltet alle Transitions ab.

Abstände in den betroffenen Komponenten kommen nur aus der Spacing-Skala. Keine freien px-Abstände. Touch-Targets sind mindestens 44px.

## Öffentliche Buchungsseite (`/b/$slug`)

Der Datum-Schritt ist ein Monatskalender (`apps/web/src/booking/MonthCalendar.tsx`, `apps/web/src/components/ui/calendar.tsx`), keine 14-Tage-Chip-Leiste. `DayChipStrip` ist nicht die geltende Fläche.

Verfügbare Tage sind sandgefüllte Kreise (`#B8956C`), mindestens 44×44px, Ziffer `#0a0a0a`. Nicht verfügbare Tage sind `#737373`, ohne Füllung, disabled, nicht fokussierbar und nicht klickbar. Keine hellbeigen `color-mix`-Markierungen. Pfeiltasten bewegen den Tag. Monatswechsel-Buttons sind mindestens 44px.

Abschnittstitel in `--text-section-title`. Die Zeitzone steht darunter in `--text-meta` und bleibt wechselbar. Laden zeigt Skeletons in Kreisform. Ohne freien Tag im Blick nennt der Schritt den nächsten freien Tag. Fehler haben Text, Danger-Rand und „Erneut versuchen“.

Zeit, Angaben und Bestätigung folgen dem Datum. Sie erben die Tokens und werden in Epic 20 nicht neu gestaltet. Zurück-Link „Alle Termine“ bleibt. Gäste sehen keinen App-Login.

## Host — Event-Typen (`/app/event-types`)

Raster mit `--admin-card-gap` 0.75rem und Seitenpadding 24px. Karten flach, Radius `--radius-md`, 1px Border. Hover ist nur ein dezenter Hintergrund `#f5f5f4`, ohne Schatten und ohne Bewegung.

Pro Karte: Titel, Dauer, Preis oder „kostenlos“, Ort-Typ als Meta. Status-Badge klein rechts oben. Aktiv ist `#16a34a` auf `#f0fdf4` in 0.75rem. Inaktiv ist neutral. Kein zweiter Farbklecks aus einer Meta-Farbe.

„Neuer Event-Type“ im Kopf ist die Sand-Schaltfläche der Seite, Schrift mindestens 16px, Gewicht 600. Pro Karte gibt es genau eine Sand-Aktion. „Link kopieren“ und Bearbeiten sind Ghost- oder Text-Buttons, mindestens 44px. Kopiert-Feedback ist ein Toast, nicht ein umgefärbter Button.

Suche filtert Titel und Slug sofort. Filter-Chips Alle / Aktiv / Inaktiv. Der gewählte Chip nutzt `--color-nav-active-bg` `#f7f3ee` mit Vordergrund-Text oder einen neutralen Rand, nicht Sand. Suche und Filter stehen in der URL. „Keine Treffer“ setzt sie zurück. Ohne Event-Types führt eine klare Sand-Aktion zum Anlegen.

Der Event-Type-Editor auf derselben Seite und die anderen Admin-Seiten werden hier nicht neu gestaltet. Die App-Navigation markiert den aktiven Punkt mit `--color-nav-active-bg`, ohne Sand-Rand.

## Was diese Datei ablöst

Slate-Text `#0F172A` und Muted `#475569`, Surface `#F8F9FA`, Border `#E2E8F0`, Radius 10px, optionales `--shadow-card`, die 14-Tage-Chip-Leiste und ein Monatskalender ohne sandgefüllte Kreise und ohne die Kontrastregel für die Ziffer gelten nicht mehr.

Firmen-Themes als Dienstleistung sind eine eigene Fläche (`frontend2/`, Ablauf in [`THEMES.md`](THEMES.md)). Sie ersetzen dieses Kit nicht.

## Agenten-Hinweise

- Öffentliche Flächen: Klassen `kalenda-page-catalog`, `kalenda-page-booking`, `kalenda-event-card` — nicht Tailwind-`dark:` für Produkt-UI.
- Neue Host-UI: Quiet-Desk-Kit (`kalenda-btn`, `kalenda-panel`, …).
- Keine neuen Features unter dem Deckel „Design“ — Layout, Kontrast und Hierarchie zuerst.
