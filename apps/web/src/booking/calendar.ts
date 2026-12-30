/** Month-grid helpers for the public booking calendar (guest TZ). */

const DE = "de-AT";

export type CalendarCell = {
  /** ISO day YYYY-MM-DD in the grid's zone, or null for padding. */
  day: string | null;
  inMonth: boolean;
};

/** First day of month as YYYY-MM-DD (calendar date, not UTC shift). */
export function monthStart(year: number, monthIndex: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  return `${year}-${m}-01`;
}

export function addMonths(isoDay: string, delta: number): { year: number; monthIndex: number } {
  const [y, m] = isoDay.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return { year: d.getUTCFullYear(), monthIndex: d.getUTCMonth() };
}

export function parseIsoDay(isoDay: string): { year: number; monthIndex: number; day: number } {
  const [y, m, d] = isoDay.split("-").map(Number) as [number, number, number];
  return { year: y, monthIndex: m - 1, day: d };
}

/** Monday-first week labels (de). */
export function weekdayLabels(): string[] {
  // 2024-01-01 was Monday
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.UTC(2024, 0, 1 + i));
    return d.toLocaleDateString(DE, { weekday: "short", timeZone: "UTC" });
  });
}

export function formatMonthTitle(year: number, monthIndex: number): string {
  return new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString(DE, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * 6×7 cells, Monday-first. `day` is local calendar YYYY-MM-DD (no TZ conversion —
 * these are date keys matching groupSlotsByDay).
 */
export function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  // getUTCDay: 0=Sun … 6=Sat → Monday-first offset
  const sunBased = first.getUTCDay();
  const mondayOffset = sunBased === 0 ? 6 : sunBased - 1;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: CalendarCell[] = [];

  for (let i = 0; i < mondayOffset; i += 1) {
    cells.push({ day: null, inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const m = String(monthIndex + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    cells.push({ day: `${year}-${m}-${dd}`, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: null, inMonth: false });
  }
  while (cells.length < 42) {
    cells.push({ day: null, inMonth: false });
  }
  return cells;
}

export function todayIsoDay(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Calendar grid date keys use UTC Y-M-D (see `buildMonthGrid`). */
export function isoDayToUtcDate(isoDay: string): Date {
  const { year, monthIndex, day } = parseIsoDay(isoDay);
  return new Date(Date.UTC(year, monthIndex, day));
}

export function utcDateToIsoDay(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
