# Triage — offene Issues älteste zuerst → Epic 100 / 101

Stand: 2026-12-15. SSOT für Backlog-Durchgang. GitHub-Spiegel: nimmdaniel/kalenda #425.

Legende: **E100** = Gate Epic #397 · **E101** = Premium #414 · **post** = nach Release · **verify** = vermutlich im Code, Abnahme dann schließen

## Welle 1 — Grundlagen (#2–#29)

| # | Titel | Status | Ziel / Nachfolger |
|---|--------|--------|-------------------|
| 2 | GCal produktiv | offen | **E100** #312 #330 · Daniel entscheidet Backend |
| 4 | Deploy Firebase/Cloud Run | offen | **E100** Epic #368, #46 → #370 #402 |
| 21 | Waitlist Epic | offen | API da · **E100** Gast-UI #318 · Mail #347 post-SMTP |
| 22 | Round-Robin Epic | offen | **verify** — Code `roundrobin.py`, Migration 0008 · Solo #319 · dann schließen |
| 24 | GCal conferenceData | offen | **post** oder #25 · nicht Daniel-Blocker |
| 25 | Video Link Mail+UI | offen | teilweise · **E100** #279 |
| 26 | Reminder gog Cron | offen | überlappt #232 Epic 19 · **E100** Minimum #279, Voll #339 |
| 27 | Stripe price_cents | offen | **verify** · Daniel: **post** (kein Stripe-Zwang) |
| 28 | Stripe Webhook | offen | **verify** · **post** für Premium wenn überhaupt |
| 29 | Analytics | offen | **verify** AnalyticsPanel + API · Abnahme → schließen, sonst Lücken als Sub |

## Welle 2 — Zukunft & Vision (#34–#70)

| # | Titel | Status | Ziel |
|---|--------|--------|------|
| 34–40 | Espo, vitalwerk, Locations, Routing… | offen | **post** (außer #41 → #314) |
| 45 | PRODUCT VISION | offen | Doku #47 #322 — keine Impl-Pflicht |
| 46 | docker-compose INSTALL | offen | **E100** #402 #370 #285 |
| 47 | README Produkt | offen | **E100** #413 #320 |
| 48 | Lizenz PRICING | offen | **E101** #415 #416 #283 |
| 49 | Demo Landing | offen | **E101** #417 |
| 51–56 | Meta/Hyros | offen | **post** ausdrücklich |
| 57 | Vercel Analytics | offen | **post** · PR #57 nicht E100 |
| 58–70 | VISION-* | offen | Roadmap #322 · Mapping in Epic-Nummern |

## Welle 3 — Epics 17–23 (Produktkern)

| Epic | # | E100-Gate |
|------|---|-----------|
| 17 Gast Absagen/Umbuchen | 214–222 | #398 #311 |
| 18 Kalender Google/Outlook | 223–231 | **post** Daniel: #330 · Mock #343 |
| 19 SMTP | 232–240 | Minimum #279 · Voll #339 #34.x |
| 20 Quiet Desk | 241,245–249,268–271 | #401 #296 |
| 21 Buchungsflow | 252–259 | #308 |
| 23 Demo-DX | 260–267 | Dev #375 · Prod #400 |
| PRs #250 / #272 | beide gemergt; #264 und #400 geschlossen | Produktions-Fixture-Gate mit Live-API und Build verifiziert |
| Coaching | 273–292 | **E100** Umsatz #406 #293 · post SMTP #291 |
| Daniel live | 274–282 | #406 Pflicht |
| 1.0 Liste | 294–313 | in #397 konsolidiert |

## Welle 4 — Neuere Epics (#315–#424)

Alle an **#397 / #414** hängen; keine parallele Priorität ohne Gate-Bezug. Discovery #332 → #408.

## Empfohlene Arbeitsreihenfolge (älteste Logik, neue Gates)

1. **#297** manuelle Gast+Admin-Checkliste in PR #440 übernehmen und abnehmen
2. **#22 #29 #27 #28** verify → schließen oder Minisub
3. **#46 #4** → #370 (ältestes Deploy-Versprechen)
4. **#214–222** + **#252–259** Gast (älteste offene Produkt-Epics)
5. **#232** nur soweit #279 reicht
6. **#274** Daniel
7. **#397 #414** Gates
