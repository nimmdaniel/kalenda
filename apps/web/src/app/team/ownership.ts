/**
 * Owner maps for event types & fixture bookings (Epic 10.4).
 * Backend ownership later — localStorage until then.
 */

const EVENT_OWNERS_KEY = "kalenda_event_owners";
const BOOKING_OWNERS_KEY = "kalenda_booking_owners";

type OwnerMap = Record<string, string>;

function readMap(key: string): OwnerMap {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as OwnerMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeMap(key: string, map: OwnerMap): void {
  localStorage.setItem(key, JSON.stringify(map));
}

export function getEventOwnerId(slug: string): string | null {
  const id = readMap(EVENT_OWNERS_KEY)[slug];
  return typeof id === "string" && id ? id : null;
}

export function setEventOwnerId(slug: string, userId: string): void {
  const map = readMap(EVENT_OWNERS_KEY);
  map[slug] = userId;
  writeMap(EVENT_OWNERS_KEY, map);
}

export function renameEventOwner(fromSlug: string, toSlug: string): void {
  if (fromSlug === toSlug) return;
  const map = readMap(EVENT_OWNERS_KEY);
  if (map[fromSlug]) {
    map[toSlug] = map[fromSlug]!;
    delete map[fromSlug];
    writeMap(EVENT_OWNERS_KEY, map);
  }
}

export function getBookingOwnerId(bookingId: string): string | null {
  const id = readMap(BOOKING_OWNERS_KEY)[bookingId];
  return typeof id === "string" && id ? id : null;
}

export function setBookingOwnerId(bookingId: string, userId: string): void {
  const map = readMap(BOOKING_OWNERS_KEY);
  map[bookingId] = userId;
  writeMap(BOOKING_OWNERS_KEY, map);
}

/** Assign fixture/demo rows without owner to the given user (once). */
export function claimUnownedEventSlugs(slugs: string[], userId: string): void {
  const map = readMap(EVENT_OWNERS_KEY);
  let dirty = false;
  for (const slug of slugs) {
    if (!map[slug]) {
      map[slug] = userId;
      dirty = true;
    }
  }
  if (dirty) writeMap(EVENT_OWNERS_KEY, map);
}

export function claimUnownedBookingIds(ids: string[], userId: string): void {
  const map = readMap(BOOKING_OWNERS_KEY);
  let dirty = false;
  for (const id of ids) {
    if (!map[id]) {
      map[id] = userId;
      dirty = true;
    }
  }
  if (dirty) writeMap(BOOKING_OWNERS_KEY, map);
}

export type ScopeMode = "mine" | "all";

export function filterByOwner<T>(
  items: T[],
  opts: {
    mode: ScopeMode;
    role: "admin" | "host";
    userId: string;
    ownerOf: (item: T) => string | null;
  },
): T[] {
  if (opts.role === "admin" && opts.mode === "all") return items;
  return items.filter((item) => {
    const owner = opts.ownerOf(item);
    // Unowned → visible to current user (legacy demo) until claimed
    if (!owner) return true;
    return owner === opts.userId;
  });
}
