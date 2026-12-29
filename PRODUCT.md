# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primärer Nutzer: der buchende Gast (Klient), der auf einer öffentlichen Buchungsseite `/b/<slug>` einen Termin bei seinem Coach/Trainer auswählt und bucht. Sekundärer Nutzer: der Admin (Betreiber), der Event-Typen und Buchungen über das Admin-API bzw. die geplante Admin-UI verwaltet.

## Product Purpose

kalenda ist ein selbst-hostbares Termin-Buchungssystem (Calendly-Ersatz). Es löst das Problem, dass Calendly Free nach der Premium-Phase nicht mehr attraktiv ist: Buchungen laufen lokal-first über calcurse (Google Calendar nur als optionales Addon), E-Mails über die CLI, Deployment später auf Firebase/Cloud Run/Supabase.

## Positioning

Open Source / B2B: kalenda soll als self-hostbare Software für Firmen anbietbar sein, nicht nur als persönliches Tool. Die kopierbare Differenz zu Calendly ist local-first und datensparsam (kein Google-Abhängigkeit im Default), combined mit Self-Hosting-Fähigkeit.

## Operating Context

- Entwicklung lokal: TanStack Start (Web, Port 3001) + FastAPI (Port 3000) + Postgres (lokal :5432), uv-Workspace.
- Kalender-Backend wählbar: `CALENDAR_BACKEND=calcurse` (Default, Events via `calcurse -i`/`-Q`) oder `=gcal` (über `gog calendar`, bestehender Login).
- Mail-Versand bei Buchung/Storno via `gog mail send`.
- Admin-API per Bearer-Token (`ADMIN_TOKEN`) geschützt.
- Ziel-Deployment: Web auf Firebase Hosting, API auf Cloud Run, DB auf Supabase.

## Capabilities and Constraints

- Event-Typen mit Fenstern, Slot-Dauer, aktiv/inaktiv (Admin-API, Issue #1 erledigt).
- Öffentliche Buchungsseite `/b/<slug>` mit Slot-Auswahl und Buchungsformular.
- Buchungs-API: Konflikt-Erkennung (409), Storno-Endpoint.
- Mail-Benachrichtigung bei Buchung/Storno (Issue #3 erledigt).
- In Planung (GitHub-Epics nimmdaniel/kalenda #5–#23): Gast-Timezone, Buchungsregeln (Buffer/Lead-Time/Tageslimit), Intake-Fragen, Admin-Web-UI, Video-Link, Reminders, Stripe-Zahlung, Analytics/No-Show, Warteliste, Round-Robin/Multi-Trainer.
- Angebot, benannt 2026-12-14: Self-Hosting plus ein firmeneigenes Theme, beides in der Dienstleistung. Ablauf und Beispiele: `docs/THEMES.md`. Die laufende App in `apps/web` bleibt vorerst beim Quiet-Desk-Kit. Im Dev-Server liegen die Schauflächen daneben unter `/frontend/` und `/frontend2/`.
- Sprache der UI voraussichtlich de-AT.

## Brand Commitments

Eigenständiges Branding, bewusst getrennt von VitalOS. Ein Firmen-Theme wird pro Auftrag aus `frontend2/themes/_template.css` gebaut. Die vier Beispiele (Siegelstunde, Nordkante, Praxis, Werkstatt) zeigen die Spanne und sind nicht die eine Produktfarbe. Das Kit der laufenden App bleibt Quiet Desk, bis ein Theme in eine Instanz übernommen wird.

## Evidence on Hand

- `docs/PLAN.md` — tiefe Ausarbeitung aller Epics mit Akzeptanzkriterien.
- `docs/THEMES.md` — Firmen-Theme als Dienstleistung, Vorlage und Beispiele.
- `DEPENDENCIES.md` — Abhängigkeiten. Arbeitsstand: Git-Commits + GitHub-Issues (kein RESULTS/NEXT im Repo).
- GitHub-Repo `nimmdaniel/kalenda` mit Issues #1–#33 (davon #1, #3 geschlossen).

## Product Principles

1. Local-first: Funktioniert ohne Google/Cloud-Abhängigkeit im Default (calcurse), Cloud-Integrationen sind optionale Addons.
2. Self-hostbar und open-source-fähig: Deployment auf eigener Infrastruktur muss erstklassig unterstützt sein.
3. Der Gast bucht ohne Reibung: öffentliche Seite, klare Slots, sofortige Bestätigung.

## Accessibility & Inclusion

Keine produktspezifischen Anforderungen established. Standard-Webanforderungen (Tastaturbedienbarkeit, Kontraste) gelten.
