import type { AdminEventTypeInput, WeeklyWindow } from "./types";

/** Mo–Fr 09:00–17:00 so a new type is bookable without JSON hacking. */
export const DEFAULT_WEEKLY_WINDOWS: WeeklyWindow[] = [0, 1, 2, 3, 4].map((day) => ({
  day,
  start: "09:00",
  end: "17:00",
}));

export function emptyEventTypeForm(): AdminEventTypeInput {
  return {
    slug: "",
    title: "",
    description: "",
    duration_minutes: 30,
    buffer_minutes: 0,
    weekly_windows: DEFAULT_WEEKLY_WINDOWS.map((w) => ({ ...w })),
    date_overrides: [],
    min_lead_hours: 0,
    max_bookings_per_day: null,
    intake_fields: [],
    video_link: "",
    location_kind: "video",
    location_text: "",
    price_cents: null,
    assigned_trainer_ids: [],
    active: true,
    follow_up_slug: "",
  };
}

/** Public booking path. `/b/$slug` stays as an alias. */
export function bookingPath(slug: string): string {
  return `/daniel/${slug}`;
}

export function bookingUrl(slug: string, origin = typeof window !== "undefined" ? window.location.origin : ""): string {
  return `${origin}${bookingPath(slug)}`;
}
