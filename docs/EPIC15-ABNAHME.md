# Epic 15 — visuelle & A11y-Abnahme

Öffentlicher Buchungsflow: `/b/<slug>`, optional `/embed/<slug>`.

## Manueller Smoke-Test

1. Buchung anlegen (Datum → Zeit → Angaben → Bestätigung).
2. Zweite Buchung auf denselben Slot → **409**, Rückkehr zur Uhrzeitwahl am selben Tag.
3. `/t/<cancel_token>` öffnen und Storno wie bisher.
4. Unbekannter Slug `/b/does-not-exist` → eigene „Termin nicht gefunden“-Seite.

## Tastatur (15.8)

- Tab-Reihenfolge: Host-Infos → Schritte → Datum-Chips (Pfeiltasten links/rechts) → Zeitzone → Slots → Mobile-Sticky „Weiter“.
- Schrittwechsel: Live-Region + Fokus auf Schritt-Überschrift.
- „Anderes Datum“: Escape schließt; Fokus kehrt zum Link zurück.

## Lighthouse (mobil)

Mit laufendem Stack (`bun run dev` in `apps/web`, API :3000):

```sh
cd apps/web
bun x lighthouse http://127.0.0.1:3001/b/erstgespraech \
  --only-categories=performance,accessibility \
  --form-factor=mobile \
  --screenEmulation.mobile \
  --output=html --output-path=./.lighthouse-booking.html
```

Ziel: Performance ≥ 90, Accessibility ≥ 95 (Werte im HTML-Bericht dokumentieren).

## Screenshots

Pro Schritt (Datum, Zeit, Angaben, Bestätigung, Fehler/Leer/Slug unbekannt) bei **360px**, **768px**, **1280px** (DevTools oder Responsively). Ablage z. B. `docs/epic15-screenshots/` für PR-Anhänge.

## Umgesetzt in Code (15.1–15.8)

- Design-Tokens & Quiet Desk (`tokens.css`, `DESIGN.md`)
- shadcn/ui im Public Flow, Day-Chips, URL-State, Sticky-Mobile, Zustände, Legal + ICS/Google
- A11y: `useBookingStepAnnounce`, Chip-Pfeiltasten, `inert` auf leerer Slot-Spalte, Dialog-Fokus-Rückgabe, Sonner mit Beschreibung