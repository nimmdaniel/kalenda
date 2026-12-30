/**
 * UI metadata not yet on EventType (Backend-Annahme #120).
 * location_type + color live in localStorage until the API grows columns.
 */

export type LocationType = "video" | "phone" | "in_person";

export type EventTypeMeta = {
  location_type: LocationType;
  color: string;
};

const KEY = "kalenda_event_type_meta";

export const LOCATION_LABELS: Record<LocationType, string> = {
  video: "Video",
  phone: "Telefon",
  in_person: "Vor Ort",
};

export const DEFAULT_META: EventTypeMeta = {
  location_type: "video",
  color: "#b8956c",
};

type MetaMap = Record<string, EventTypeMeta>;

function readAll(): MetaMap {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as MetaMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map: MetaMap): void {
  localStorage.setItem(KEY, JSON.stringify(map));
}

export function getEventTypeMeta(slug: string): EventTypeMeta {
  const hit = readAll()[slug];
  if (!hit) return { ...DEFAULT_META };
  return {
    location_type: hit.location_type || DEFAULT_META.location_type,
    color: /^#[0-9a-fA-F]{6}$/.test(hit.color) ? hit.color : DEFAULT_META.color,
  };
}

export function setEventTypeMeta(slug: string, meta: EventTypeMeta): void {
  const map = readAll();
  map[slug] = {
    location_type: meta.location_type,
    color: meta.color,
  };
  writeAll(map);
}

export function renameEventTypeMeta(fromSlug: string, toSlug: string): void {
  if (fromSlug === toSlug) return;
  const map = readAll();
  if (map[fromSlug]) {
    map[toSlug] = map[fromSlug]!;
    delete map[fromSlug];
    writeAll(map);
  }
}
