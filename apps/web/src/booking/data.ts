import { apiOrigin } from "../api-origin";
import { env } from "../env";

import {
  cancelFixtureBooking,
  fixtureBooking,
  fixtureEventType,
  fixtureEventTypes,
  fixtureSlots,
  getFixtureBooking,
} from "./fixtures";
import type {
  Booking,
  BookingSource,
  CreateBookingInput,
  EventTypePublic,
  PublicCreateBookingBody,
  Slot,
} from "./types";
import { BookingApiError } from "./types";

type Result<T> = { data: T; source: BookingSource };

type ErrorBody = {
  detail?:
    | string
    | { field_errors?: Record<string, string>; missing_required?: string[] }
    | Array<{ loc?: (string | number)[]; msg?: string }>;
};

function parseApiError(status: number, body: ErrorBody): BookingApiError {
  const detail = body.detail;
  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    for (const item of detail) {
      const loc = item.loc ?? [];
      const key = String(loc[loc.length - 1] ?? "_form");
      if (item.msg && !fieldErrors[key]) fieldErrors[key] = item.msg;
    }
    if (Object.keys(fieldErrors).length > 0) {
      return new BookingApiError(status, "Bitte prüfe deine Angaben.", fieldErrors);
    }
  }
  if (typeof detail === "object" && detail !== null && "field_errors" in detail && detail.field_errors) {
    return new BookingApiError(status, "Bitte prüfe deine Angaben.", detail.field_errors);
  }
  if (typeof detail === "object" && detail !== null && "missing_required" in detail) {
    const missing = (detail as { missing_required?: string[] }).missing_required ?? [];
    const fieldErrors: Record<string, string> = {};
    for (const key of missing) fieldErrors[key] = "Pflichtfeld";
    return new BookingApiError(status, "Bitte prüfe deine Angaben.", fieldErrors);
  }
  if (typeof detail === "string") {
    if (status === 409) {
      const msg =
        detail.includes("daily booking limit")
          ? "Für diesen Termintyp ist das Tageslimit erreicht — bitte einen anderen Tag wählen."
          : detail.includes("slot overlaps")
            ? "Der Termin kollidiert mit deinem Kalender — bitte eine andere Uhrzeit wählen."
            : detail.includes("trainers are busy")
              ? "In diesem Zeitraum ist kein Trainer frei — bitte eine andere Uhrzeit wählen."
              : "Dieser Termin wurde gerade vergeben. Bitte wähle eine andere Uhrzeit.";
      return new BookingApiError(status, msg);
    }
    return new BookingApiError(status, detail);
  }
  return new BookingApiError(status, `Anfrage fehlgeschlagen (${status})`);
}

const API_FETCH_TIMEOUT_MS = 12_000;

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), API_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as ErrorBody;
      throw parseApiError(res.status, body);
    }
    return res.json() as Promise<T>;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new BookingApiError(504, "Server antwortet nicht — bitte kurz warten und neu laden.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  return requestJson(`${apiOrigin(env.VITE_API_URL)}/api/booking${path}`, init);
}

async function publicFetch<T>(path: string, init?: RequestInit): Promise<T> {
  return requestJson(`${apiOrigin(env.VITE_API_URL)}/api/public${path}`, init);
}

/** Fixtures only in non-production dev when demo mode is on (#264). */
const demoEnabled =
  !import.meta.env.PROD && import.meta.env.VITE_KALENDA_DEMO !== "false";

export async function listEventTypes(): Promise<Result<EventTypePublic[]>> {
  try {
    const data = await apiFetch<EventTypePublic[]>("/eventtypes");
    return { data, source: "api" };
  } catch (error) {
    if (!demoEnabled) throw error;
    return { data: fixtureEventTypes(), source: "fixture" };
  }
}

export async function getEventType(slug: string): Promise<Result<EventTypePublic>> {
  try {
    const data = await apiFetch<EventTypePublic>(`/eventtypes/${encodeURIComponent(slug)}`);
    return { data, source: "api" };
  } catch (err) {
    if (err instanceof BookingApiError && err.status === 404) {
      throw err;
    }
    if (!demoEnabled) {
      throw err;
    }
    const data = fixtureEventType(slug);
    if (!data) throw new Error("Unbekannter Event-Typ");
    return { data, source: "fixture" };
  }
}

/** Guest month view. Admin lists keep the 14-day default. */
export const BOOKING_HORIZON_DAYS = 62;

// The guest calendar formats absolute slot times in the browser's selected timezone.
const GUEST_SLOTS_TIMEZONE = "UTC";

function availabilityPath(slug: string, tz: string, days: number, now: number): string {
  const start = new Date(now).toISOString().slice(0, 10);
  const end = new Date(now + days * 86_400_000).toISOString().slice(0, 10);
  return `/availability?slug=${encodeURIComponent(slug)}&start_date=${start}&end_date=${end}&tz=${encodeURIComponent(tz)}`;
}

export function guestAvailabilityUrl(slug: string): string {
  return `${apiOrigin(env.VITE_API_URL)}/api/booking${availabilityPath(slug, GUEST_SLOTS_TIMEZONE, BOOKING_HORIZON_DAYS, Date.now())}`;
}

export function getGuestAvailability(slug: string): Promise<Result<Slot[]>> {
  return getAvailability(slug, GUEST_SLOTS_TIMEZONE, BOOKING_HORIZON_DAYS);
}

export async function getAvailability(
  slug: string,
  tz: string,
  days = 14,
): Promise<Result<Slot[]>> {
  try {
    const data = await apiFetch<Slot[]>(availabilityPath(slug, tz, days, Date.now()));
    return { data, source: "api" };
  } catch (error) {
    if (!demoEnabled) throw error;
    return { data: fixtureSlots(slug, days), source: "fixture" };
  }
}

export async function createBooking(
  input: CreateBookingInput,
  durationMinutes: number,
  preferFixture: boolean,
): Promise<Result<Booking>> {
  if (demoEnabled && preferFixture) {
    return { data: fixtureBooking(input, durationMinutes), source: "fixture" };
  }
  const slug = input.event_type_slug;
  const publicBody: PublicCreateBookingBody = {
    start: input.start,
    guest_name: input.guest_name,
    guest_email: input.guest_email,
    guest_phone: input.guest_phone,
    guest_note: input.notes,
    tz: input.tz,
    privacy_accepted: input.privacy_accepted ?? true,
    website: input.website ?? "",
    answers: input.answers,
  };
  // Do not retry a write through another endpoint when its outcome is unknown.
  const data = await publicFetch<Booking>(
    `/event-types/${encodeURIComponent(slug)}/bookings`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(publicBody),
    },
  );
  return { data, source: "api" };
}

export async function getBookingByToken(token: string): Promise<Result<Booking>> {
  try {
    try {
      const data = await publicFetch<Booking>(`/bookings/${encodeURIComponent(token)}`);
      return { data, source: "api" };
    } catch {
      const data = await apiFetch<Booking>(`/bookings/${encodeURIComponent(token)}`);
      return { data, source: "api" };
    }
  } catch (err) {
    const fixture = demoEnabled ? getFixtureBooking(token) : null;
    if (fixture) return { data: fixture, source: "fixture" };
    if (err instanceof BookingApiError && err.status === 404) {
      throw new Error("Dieser Link ist ungültig oder abgelaufen.");
    }
    throw err instanceof Error ? err : new Error(String(err));
  }
}

export async function cancelBookingByToken(
  token: string,
  preferFixture: boolean,
): Promise<Result<Booking>> {
  if (demoEnabled && preferFixture) {
    const data = cancelFixtureBooking(token);
    if (!data) throw new Error("Dieser Link ist ungültig oder abgelaufen.");
    return { data, source: "fixture" };
  }
  const data = await apiFetch<Booking>(`/bookings/${encodeURIComponent(token)}/cancel`, {
    method: "POST",
  });
  return { data, source: "api" };
}
