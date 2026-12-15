---
name: kalenda
description: Self-hostbares Termin-Buchungssystem — ruhige, klare Buchungsseite für 1:1-Termine
colors:
  primary: "#B8956C"
  primary-hover: "#9A7A55"
  neutral-bg: "#ffffff"
  neutral-text: "#0a0a0a"
  neutral-border: "#e5e5e5"
  danger: "#dc2626"
typography:
  display:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  control: "0.75rem"
  panel: "1.25rem"
  pill: "999px"
spacing:
  sm: "0.5rem"
  md: "1rem"
  lg: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.neutral-bg}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.neutral-bg}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  slot-button:
    backgroundColor: "{colors.neutral-bg}"
    textColor: "{colors.neutral-text}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  slot-button-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.neutral-bg}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  input-field:
    backgroundColor: "{colors.neutral-bg}"
    textColor: "{colors.neutral-text}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  card:
    backgroundColor: "{colors.neutral-bg}"
    textColor: "{colors.neutral-text}"
    rounded: "{rounded.panel}"
    padding: "24px"
---

# Design System: kalenda

## Overview

**Creative North Star: "The Quiet Desk"**

kalenda ist eine ruhige, aufgeräumte Buchungsfläche: Der Gast soll einen Termin buchen können, ohne abgelenkt zu werden. Vertrauen entsteht durch Klarheit — freie Zeiten auf einen Blick, ein Formular ohne Ballast, eine sofortige Bestätigung. Das System ist bewusst unaufdringlich; es tritt hinter die Buchung zurück.

**Key Characteristics:**
- Maximale Reduktion: eine Spalte, eine Aufgabe pro Bildschirmzustand
- Freie Slots als ruhige Zeit-Chips, nicht als Kalender-Grid
- Deutsch (de-AT) in der gesamten UI
- Flat by default: Oberflächen sind im Ruhezustand flach

## Colors

Die Palette ist bewusst schlank: ein einzelner Akzent auf neutralem Grund. Die incumbent Implementierung nutzt Schwarz als Akzent; die bestätigte Richtung ist ein **warmes Sand/Gold** als primärer Akzent (exakter Hex-Wert bei Implementierung auflösen — `[to be resolved during implementation]`).

### Primary
- **Warm Sand / Gold** (`#B8956C`, Hover `#9A7A55`): Akzent für Primär-Buttons, ausgewählte Slots, Bestätigungszustand. Darf auf ≤10 % einer Fläche stehen — seine Seltenheit ist der Punkt. Aufgelöst 2026-12-13.

### Neutral
- **Reines Weiß** (#ffffff): Seiten- und Kartenhintergrund (hell).
- **Tinten-Schwarz** (#0a0a0a): Primärtext (hell).
- **Helles Grau** (#e5e5e5): Ränder von Karten, Inputs und Slot-Chips (hell).

### Dark (auto via `prefers-color-scheme`, Owner 2026-12-14)
- **Nacht-Grund** (#121212) / **Tinte** (#f5f5f4) / **Rand** (#2a2a2a).
- Akzent etwas heller: `#C4A574` / Hover `#D4B584`, Accent-Ink auf dem Button = Nacht-Grund.
- Kein manueller Toggle nötig für v1 — OS entscheidet; `data-theme` bleibt für Override.

### Named Rules
**The One Accent Rule.** Genau eine Akzentfarbe pro Screen. Sie erscheint nur auf primären Aktionen und dem ausgewählten Zustand — nie als Dekoration.

## Typography

**Display Font:** System-Sans (ui-sans-serif, system-ui) — kein Webfont, schnell und unaufdringlich.
**Body Font:** System-Sans (gleich wie Display).

**Character:** Eine einzige Familie, distinguished nur durch Größe und Gewicht. Ruhig, funktional, schnell ladend.

### Hierarchy
- **Display** (600, 1.875rem / 30px, lh 1.2): Seitentitel („Termin buchen — {slug}").
- **Headline** (600, 1.25rem / 20px, lh 1.3): Abschnittsüberschriften (Tag, Formular).
- **Title** (600, 1.125rem): Bestätigungs-Header.
- **Body** (400, 1rem / 16px, lh 1.5): Fließtext, Hinweise.
- **Label** (400, 0.875rem / 14px, lh 1.4): Sekundärtext, Storno-Hinweis.

## Layout

- Einspaltig, zentriert: `max-w-2xl mx-auto`, vertikaler Rhythmus über `gap-6` (24px), Seiten-Padding `p-8` (32px).
- Slots gruppiert nach Tag: Abschnitts-Header + flex-wrap Row von Zeit-Chips (`gap-2`).
- Formular als eigene Karte, erscheint erst nach Slot-Auswahl.
- Mobile-first: funktioniert ab schmalen Viewports ohne horizontales Scrollen.

## Elevation & Depth

**Flat by default.** Karten und Formularblöcke sind im Ruhezustand flach mit 1px-Rand (#e5e5e5), keine Schatten. Tiefe entsteht nur über Tonwert (weiß auf weiß mit Rand) und — bei Bedarf — einen dezenten Schatten ausschließlich als Zustandsreaktion (Hover/Fokus). Keine gestapelten Ebenen.

## Shapes

- Tage im Kalender sind Kreise. Knöpfe, Uhrzeiten und Status sind Pillen. Felder 12px. Karten 20px.
- Owner 2026-12-14: „mir ist das runde lieber.“ (nach „calendly ist relativ rund und kalenda ist kantig as fuck“).
- Owner 2026-12-15: „Die runden Ecken gelten ab jetzt auch für alle künftigen Epics, statt 4 und 8 Pixel.“
- Keine Verzierungen, keine Verläufe.

## Components

### Buttons
- **Primary:** Akzent-Hintergrund, weiße Schrift, Pille, padding 8px 16px; Hover: abgedunkelter Akzent; Disabled: 50 % Deckkraft.
- **Slot-Chip:** weißer Grund, 1px-Rand, Pille, padding 4px 12px; ausgewählter Zustand: Akzent-Hintergrund, weiße Schrift.

### Cards / Containers
- **Corner Style:** 20px (`--radius-panel`).
- **Background:** Weiß.
- **Border:** 1px #e5e5e5, kein Schatten im Ruhezustand.
- **Internal Padding:** 24px.

### Inputs / Fields
- **Style:** 1px-Rand #e5e5e5, weißer Grund, radius 12px, padding 8px 12px. Felder bleiben keine Pille, damit ein mehrzeiliges Feld benutzbar bleibt.
- **Focus:** Browser-Default-Ring (in Implementierung konsistent auf Akzentfarbe setzen).
- **Error:** rote Fehlermeldung über dem Formular (Text #dc2626), nie nur über Farbe.

### Navigation
- Keine globale Navigation auf der Buchungsseite — der Gast kommt über einen direkten Link und verlässt die Seite nach der Buchung.

## Do's and Don'ts

### Do:
- **Do** die Buchungsseite einspaltig und auf den nächsten Schritt fokussiert halten.
- **Do** Zeiten und Daten immer de-AT formatiert anzeigen (`toLocaleString("de-AT")`).
- **Do** Fehler als Klartext über dem Formular melden.
- **Do** genau einen Akzent pro Screen verwenden.

### Don't:
- **Don't** Schatten als Dekoration im Ruhezustand einsetzen.
- **Don't** mehr als eine Akzentfarbe einführen.
- **Don't** Webfonts laden, die die Ladezeit der Buchungsseite erhöhen.
- **Don't** den Kalender als dichtes Grid darstellen — Zeit-Chips pro Tag bleiben.
