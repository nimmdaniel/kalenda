# Kalenda Roadmap — ein Kanon pro Thema

Stand: 2026-12-15. GitHub: [#428](https://github.com/nimmdaniel/kalenda/issues/428) (Dedup), Ship: [#397](https://github.com/nimmdaniel/kalenda/issues/397) + Premium [#414](https://github.com/nimmdaniel/kalenda/issues/414).

**Regel:** Pro Thema gibt es genau **ein** führendes Epic/Issue („Kanon“). Weitere Issues verweisen darauf; keine parallele Umsetzung ohne Sub-Task am Kanon.

## North Star & Ship

| Thema | Kanon | Doppel / nur Gate |
|--------|--------|-------------------|
| Ship technisch + verkaufbar | **#397** Epic 100 | #294 (#27 1.0-Liste) = gleiche Inhalte, **#397 führt** |
| Premium verkaufbar | **#414** Epic 101 | #360 #277 nur operative Teile → unter #414 |
| Daniel Umsatz | **#293** | Gate **#406** innerhalb #397 |
| Triage älteste Issues | **#425** | `docs/TRIAGE-OLDEST-ISSUES.md` |

## Gast & Buchung

| Thema | Kanon | Duplikate / Hinweise |
|--------|--------|---------------------|
| Absagen / Umbuchen | **#214** Epic 17 | Gate #398 #311 |
| Buchungsflow UI (Zeit, Form, Confirm) | **#259** (Rollup) | Subs **#252–#257**, **#258** Embed; **#251** = Theme ≠ Flow |
| Firmen-Theme (Sales) | **#251** | frontend2; Premium **#422** |
| Quiet Desk Design SSOT | **#241** + `docs/epics/epic-20-ergaenzung.md` | #245–#249; Polish **#268–#271** nur wenn nicht in Ergänzung erledigt; **#251 ≠ #259** |
| Selbstbedienung /t/token | **#257** #220 | Teil von #259 |

## Admin & Daten

| Thema | Kanon | Duplikate |
|--------|--------|-----------|
| Admin Preis/Intake/Regeln | **#301** #304 #305 | Gate #399; nicht zweites Epic |
| Fixture Prod | **#264 / #400 closed** | PR #272 merged; Produktions-Fixture-Fallback aus; Live-API und Build verifiziert |
| Coaching Conversion | **#273** | #284–#292 = Subs, kein zweites Epic |
| Analytics | **#29** bis Abnahme | #66 Vision; Abnahme **#427** |
| Round-Robin | **#22** bis Abnahme | **#426**; #319 Solo-UI |

## Mail & Erinnerung

| Thema | Kanon | Duplikate |
|--------|--------|-----------|
| SMTP vollständig | **#232** Epic 19 | **#339** Epic 34 = **nur Lücken** zu #232, nicht zweites SMTP-Epic |
| Go-Live ohne SMTP | **#279** (#274) | **#26** Reminder gog = alt, **nicht parallel** bauen → Entscheid in #430 |
| Erinnerungen | **#237** unter #232 | #291 = Host Coaching, Epic 19 später |

## Hosten & Deploy

| Thema | Kanon | Duplikate |
|--------|--------|-----------|
| Self-Host installierbar | **#370** (#46 Umsetzung) | **#4** Vision Cloud = **Alternative**, Kanon Compose **#368** → ein Deliverable #370; #285 #278 Subs |
| Ops Go-Live | **#326** Epic 30 | #295 #298 #319 #320 als Gates #403 |
| Kalender Konflikt | **#330** Entscheid | Epic **#223** post-1.0 außer Daniel braucht gcal |

## Dev & Demo

| Thema | Kanon | Duplikate |
|--------|--------|-----------|
| Demo/DX | **#260** Epic 23 | **#375** Epic 38 = **Ergänzungen**, keine zweite Epic-23; Subs #261–#267 + #378–#386 |

## Discovery & Wettbewerb

| Thema | Kanon | Duplikate |
|--------|--------|-----------|
| ICP / Trainer | **#332** | #331 Log |
| Preis / Wettbewerb | **#359** + **#415** | #283 #37.x #364 |
| Visionen #58–#70 | **#322** Tabelle | keine Implementation |

## Post-1.0 (explizit nicht Ship)

#34 Espo, #35 vitalwerk, #51–#56 Meta, #57 Vercel, #37–#39 Calendly-Advanced, Epic **#223** optional.

## Reihenfolge (Roadmap, nicht Issue-Nummer)

```mermaid
flowchart LR
  P0[#297 manuelle Gast+Admin-QA-Checkliste]
  V[#426 #427 verify]
  G[#214 #259 Gast]
  D[#274 Daniel]
  S[#370 Self-Host]
  E[#397 Epic100]
  P[#414 Epic101]
  P0 --> V --> G --> D --> S --> E --> P
```
