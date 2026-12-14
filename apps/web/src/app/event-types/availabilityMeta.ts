/**
 * Availability extras not on EventType yet (Epic #125).
 * Date overrides + timezone → localStorage until Backend columns/API exist.
 * weekly_windows / buffer / min_lead / max_bookings_per_day stay on the API.
 */

export type OverrideWindow = { start: string; end: string };

export type DateOverride = {
  date: string; // YYYY-MM-DD
  kind: "closed" | "custom";
  windows: OverrideWindow[];
};

export type AvailabilityExtras = {
  timezone: string;
  overrides: DateOverride[];
};

const KEY = "kalenda_availability_meta";

export const DEFAULT_TIMEZONE = "Europe/Vienna";

type Store = Record<string, AvailabilityExtras>;

function readAll(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Store;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(store: Store): void {
  localStorage.setItem(KEY, JSON.stringify(store));
}

export function getAvailabilityExtras(slug: string): AvailabilityExtras {
  const hit = readAll()[slug];
  if (!hit) {
    return { timezone: DEFAULT_TIMEZONE, overrides: [] };
  }
  return {
    timezone: hit.timezone || DEFAULT_TIMEZONE,
    overrides: Array.isArray(hit.overrides) ? hit.overrides : [],
  };
}

export function setAvailabilityExtras(slug: string, extras: AvailabilityExtras): void {
  const store = readAll();
  store[slug] = {
    timezone: extras.timezone || DEFAULT_TIMEZONE,
    overrides: extras.overrides,
  };
  writeAll(store);
}

export function validateOverrides(overrides: DateOverride[]): string | null {
  for (const o of overrides) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.date)) {
      return `Ungültiges Datum: ${o.date}`;
    }
    if (o.kind === "custom") {
      if (o.windows.length === 0) {
        return `${o.date}: eigene Fenster brauchen mindestens eine Zeitspanne.`;
      }
      for (const w of o.windows) {
        if (!(w.end > w.start)) {
          return `${o.date}: Ende muss nach Start liegen (${w.start}–${w.end}).`;
        }
      }
    }
  }
  return null;
}

/** Common IANA zones for AT/DE/CH demos + guest browser zone. */
export function timezoneChoices(browserTz: string): string[] {
  const base = [
    "Europe/Vienna",
    "Europe/Berlin",
    "Europe/Zurich",
    "UTC",
    "Europe/London",
    "America/New_York",
  ];
  if (browserTz && !base.includes(browserTz)) base.unshift(browserTz);
  return [...new Set(base)];
}
