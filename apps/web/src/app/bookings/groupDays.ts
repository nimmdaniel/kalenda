import type { HostBooking } from "./types";

export type DayGroup = { label: string; dayKey: string; items: HostBooking[] };

function dayKeyInTz(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone });
}

function dayLabel(iso: string, timeZone: string, now = new Date()): string {
  const key = dayKeyInTz(iso, timeZone);
  const today = dayKeyInTz(now.toISOString(), timeZone);
  const tomorrow = dayKeyInTz(
    new Date(now.getTime() + 86_400_000).toISOString(),
    timeZone,
  );
  if (key === today) return "Heute";
  if (key === tomorrow) return "Morgen";
  return new Date(iso).toLocaleDateString("de-AT", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone,
  });
}

/** Group bookings by calendar day (German labels for today/tomorrow). */
export function groupBookingsByDay(
  items: HostBooking[],
  timeZone: string,
): DayGroup[] {
  const map = new Map<string, DayGroup>();
  for (const b of items) {
    const dayKey = dayKeyInTz(b.start, timeZone);
    let g = map.get(dayKey);
    if (!g) {
      g = { dayKey, label: dayLabel(b.start, timeZone), items: [] };
      map.set(dayKey, g);
    }
    g.items.push(b);
  }
  return [...map.values()];
}