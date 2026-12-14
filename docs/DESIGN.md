# Kalenda Design — Calendly-Patterns (ohne 1:1-Kopie)

Ziel: extreme Klarheit, minimale Reibung, light-first. Tokens: `apps/web/src/design/tokens.css`. Kit: `apps/web/src/design/kit.css`.

## Visuelle Sprache

| Token / Regel | Wert / Verhalten |
|---|---|
| Canvas | `#FFFFFF` / Surface `#F8F9FA` |
| Text | `#0F172A` (wichtig), muted `#475569` (Nebeninfo) |
| Primär | Branding `--color-accent` (Epic 6); Buttons, selected, Links |
| Cards | Weiß, Border `#E2E8F0`, optional `--shadow-card`, Radius `10px` (`--radius-panel`) |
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

## Öffentliche Event-Übersicht (`/`)

- Host-Name/Logo prominent.
- Event-Types als Cards (Grid; Solo nicht verloren).
- Klick → Booking-Flow.
- Empty/Loading klar.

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

## Agenten-Hinweise

- Öffentliche Flächen: Klassen `kalenda-page-catalog`, `kalenda-page-booking`, `kalenda-event-card` — nicht Tailwind-`dark:` für Produkt-UI.
- Neue Host-UI: Quiet-Desk-Kit (`kalenda-btn`, `kalenda-panel`, …), Calendly-Card-Pattern oben.
- Keine neuen Features unter dem Deckel „Design“ — Layout/Kontrast/Hierarchie zuerst.
