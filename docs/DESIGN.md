# Kalenda Design — The Quiet Desk

Ziel: ruhige, aufgeräumte Fläche; eine Aufgabe pro Zustand; mobile-first; **flat by default** (keine Schatten im Ruhezustand auf öffentlichem Datum-Schritt und Event-Type-Übersicht). Tokens: `apps/web/src/design/tokens.css`. Kit: `apps/web/src/design/kit.css`.

## Visuelle Sprache (Epic 20)

| Token / Regel | Wert / Verhalten |
|---|---|
| Canvas | `--color-background` `#FFFFFF` / muted `#F5F5F4` |
| Text | `--color-foreground` `#0A0A0A`, meta `--color-muted-foreground` `#737373` |
| Primär (Sand) | `--color-primary` `#B8956C`, hover `#9A7A55`, FG `#FFFFFF` |
| Kontrast | Weiß auf Sand nur für **Primär-Buttons** (≥16px, weight 600). Kleiner Sand-Text auf Weiß vermeiden. |
| Status aktiv | `--color-status-active` auf `--color-status-active-bg` |
| Nav aktiv | Hintergrund `--color-nav-active-bg` |
| Radius | Tage Kreis, Knöpfe und Slots `--radius-pill`, Felder `--radius-control` 12px, Karten `--radius-panel` 20px. Owner 2026-12-14: „mir ist das runde lieber.“ |
| Admin | `--admin-card-gap` 0.75rem, `--admin-page-padding` 1.5rem |
| Legacy | `--color-accent` = `--color-primary` (bestehendes Kit) |
| shadcn | `--background`, `--foreground`, `--primary`, … in `tokens.css`; Tailwind via `@theme` in `index.css` |
| Kontrast AA | Fließtext `#0A0A0A` auf Weiß; Muted `#737373` auf Weiß ≥4.5:1; Primär-Button weiß auf Sand nur ≥16px/600 |
| Dark | Nur `data-theme="dark"` — **kein** OS-Auto-Dark |
| Powered by | Klein unten; Toggle `showPoweredBy` (Epic 6) |

Kein helles Grau für Titel/Primärinfos. Wenig Deko — Lesbarkeit > Spielerei.

## Öffentliche Booking-Page (`/b/$slug`)

**Layout:** 2 Spalten ab ~768px; mobil stacked.

1. **Links/oben — Details:** Logo/Avatar, Host-Name, Event-Titel groß, Dauer + Ort (+ Preis) direkt darunter, kurze Beschreibung.
2. **Rechts — Wann:** Monatskalender dominant → nach Tagwahl Slots daneben/darunter.
3. Timezone unter dem Kalender (Auto-Detect + manuell).
4. Formular **erst nach** Slot.
5. Confirmation: Zusammenfassung; CTA aus Branding.

Invitees: kein „App anmelden“. Zurück-Link „Alle Termine“ ok.

**A11y & Abnahme (Epic 15):** Live-Region bei Schrittwechsel, Fokus auf Schritt-Titel, Pfeiltasten im Monatskalender — Checkliste und Lighthouse in [`EPIC15-ABNAHME.md`](EPIC15-ABNAHME.md). Der 14-Tage-Streifen ist nicht der Datumsschritt.

## Öffentliche Event-Übersicht (`/`)

- Host-Name/Logo prominent.
- Event-Types als Cards (Grid; Solo nicht verloren).
- Klick → Booking-Flow.
- Empty/Loading klar.

## Host-Shell (`/app`)

Ab 768px bleibt die Navigation links stehen, die Seite rechts. Einstellungen: Abschnitte links, Formular rechts. Schmaler: Menü-Knopf.

## Host — Event Types (`/app/event-types`)

**Primäres Objekt = teilbarer Link.**

- Cards/Liste: Name, Dauer, Location-Typ, Status (aktiv/inaktiv), Slug + **Copy** sofort sichtbar.
- CTA oben rechts: „Neu anlegen“.
- Suche + Statusfilter oben.
- Weitere Aktionen: Edit, Availability, View page, Delete — kompakt (Menü oder Button-Row).
- Farbakzent (Meta-Farbe) an der Card.

## Availability

- Woche Mo–So als klare Fenster-Liste.
- Overrides + Buffer getrennt.
- Timezone prominent.

## Booking-Schrittfolge (strikt linear)

1. Details sehen  
2. Datum  
3. Zeit  
4. Form (Name, Email, optionale Intake)  
5. Confirmation  

## Branding (Epic 6)

Greift auf `/`, `/b/*`, Embed-iframe: Logo, Primärfarbe, Confirmation-Texte, Powered-by-Toggle, Custom CSS/HTML (Host-owned).

Firmen-Themes als Dienstleistung sind eine eigene Fläche (`frontend2/`, Ablauf in [`THEMES.md`](THEMES.md)). Sie ersetzen dieses Kit nicht. Im Dev-Server liegen sie unter `/frontend/` und `/frontend2/`. Die Buchung auf `/` bleibt dieses Kit.

## Agenten-Hinweise

- Öffentliche Flächen: Klassen `kalenda-page-catalog`, `kalenda-page-booking`, `kalenda-event-card` — nicht Tailwind-`dark:` für Produkt-UI.
- Neue Host-UI: Quiet-Desk-Kit (`kalenda-btn`, `kalenda-panel`, …), Calendly-Card-Pattern oben.
- Keine neuen Features unter dem Deckel „Design“ — Layout/Kontrast/Hierarchie zuerst.
