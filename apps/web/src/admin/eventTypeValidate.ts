import type { AdminEventTypeInput, WeeklyWindow } from "./types";

const TIME_RE = /^\d{2}:\d{2}$/;

export function windowIsValid(w: WeeklyWindow): boolean {
  if (!TIME_RE.test(w.start) || !TIME_RE.test(w.end)) return false;
  return w.end > w.start;
}

/** Returns a German error message or null if the form may be submitted. */
export function validateEventTypeForm(form: AdminEventTypeInput): string | null {
  if (!form.title.trim()) return "Titel fehlt.";
  if (!form.slug.trim()) return "Slug fehlt.";
  if (form.duration_minutes < 5) return "Dauer muss mindestens 5 Minuten sein.";
  if (form.buffer_minutes < 0) return "Puffer darf nicht negativ sein.";
  if (form.min_lead_hours < 0) return "Vorlauf darf nicht negativ sein.";
  if (form.max_bookings_per_day !== null && form.max_bookings_per_day < 1) {
    return "Max. Buchungen/Tag muss mindestens 1 sein oder leer.";
  }
  if (form.price_cents != null && form.price_cents < 0) {
    return "Preis darf nicht negativ sein.";
  }

  if (form.weekly_windows.length === 0) {
    return "Mindestens ein Verfügbarkeitsfenster setzen.";
  }
  for (const w of form.weekly_windows) {
    if (w.day < 0 || w.day > 6) return "Ungültiger Wochentag.";
    if (!windowIsValid(w)) {
      return `Fenster ungültig (Ende muss nach Start liegen): Tag ${w.day} ${w.start}–${w.end}.`;
    }
  }

  for (const f of form.intake_fields) {
    if (!f.label.trim()) return "Jedes Intake-Feld braucht ein Label.";
    if (!f.key.trim()) return "Jedes Intake-Feld braucht einen Key.";
    if (f.type === "select" && f.options.filter((o) => o.trim()).length === 0) {
      return `Select „${f.label}“ braucht mindestens eine Option.`;
    }
  }

  return null;
}

export function eurosToCents(euros: string): number | null {
  const trimmed = euros.trim().replace(",", ".");
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function centsToEurosInput(cents: number | null | undefined): string {
  if (cents == null) return "";
  return (cents / 100).toFixed(2);
}
