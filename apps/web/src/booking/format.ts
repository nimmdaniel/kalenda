const DE = "de-AT";

export function guestTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Vienna";
}

export function formatDayHeading(isoDay: string, timeZone: string): string {
  return new Date(`${isoDay}T12:00:00`).toLocaleDateString(DE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  });
}

export function formatDayChip(isoDay: string, timeZone: string): { weekday: string; date: string } {
  const d = new Date(`${isoDay}T12:00:00`);
  return {
    weekday: d.toLocaleDateString(DE, { weekday: "short", timeZone }),
    date: d.toLocaleDateString(DE, { day: "numeric", month: "short", timeZone }),
  };
}

export function formatTime(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleTimeString(DE, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}

export function formatDateTime(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleString(DE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}

export function dayKey(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} Min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} Std` : `${h} Std ${m} Min`;
}

export function formatPrice(cents: number | null | undefined): string | null {
  if (cents == null || cents <= 0) return null;
  return new Intl.NumberFormat(DE, { style: "currency", currency: "EUR" }).format(cents / 100);
}

export function groupSlotsByDay<T extends { start: string }>(
  slots: T[],
  timeZone: string,
): { day: string; slots: T[] }[] {
  const map = new Map<string, T[]>();
  for (const s of slots) {
    const key = dayKey(s.start, timeZone);
    const list = map.get(key);
    if (list) list.push(s);
    else map.set(key, [s]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, daySlots]) => ({ day, slots: daySlots }));
}

export function formatTimezoneLabelShort(tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat(DE, {
      timeZone: tz,
      timeZoneName: "shortOffset",
    }).formatToParts(new Date());
    const offset = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    return offset ? `${tz} · ${offset}` : tz;
  } catch {
    return tz;
  }
}
