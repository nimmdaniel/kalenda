import { env } from "../env";

import {
  fixtureBooking,
  fixtureEventType,
  fixtureEventTypes,
  fixtureSlots,
} from "./fixtures";
import type {
  Booking,
  BookingSource,
  CreateBookingInput,
  EventTypePublic,
  Slot,
} from "./types";

type Result<T> = { data: T; source: BookingSource };

function apiBase(): string {
  return env.VITE_API_URL.replace(/\/+$/u, "");
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase()}/api/booking${path}`, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail ?? `Anfrage fehlgeschlagen (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function listEventTypes(): Promise<Result<EventTypePublic[]>> {
  try {
    const data = await apiFetch<EventTypePublic[]>("/eventtypes");
    return { data, source: "api" };
  } catch {
    return { data: fixtureEventTypes(), source: "fixture" };
  }
}

export async function getEventType(slug: string): Promise<Result<EventTypePublic>> {
  try {
    const data = await apiFetch<EventTypePublic>(`/eventtypes/${encodeURIComponent(slug)}`);
    return { data, source: "api" };
  } catch {
    const data = fixtureEventType(slug);
    if (!data) throw new Error("Unbekannter Event-Typ");
    return { data, source: "fixture" };
  }
}

export async function getAvailability(
  slug: string,
  tz: string,
  days = 14,
): Promise<Result<Slot[]>> {
  const start = new Date().toISOString().slice(0, 10);
  const end = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  try {
    const data = await apiFetch<Slot[]>(
      `/availability?slug=${encodeURIComponent(slug)}&start_date=${start}&end_date=${end}&tz=${encodeURIComponent(tz)}`,
    );
    return { data, source: "api" };
  } catch {
    return { data: fixtureSlots(slug), source: "fixture" };
  }
}

export async function createBooking(
  input: CreateBookingInput,
  durationMinutes: number,
  preferFixture: boolean,
): Promise<Result<Booking>> {
  if (preferFixture) {
    return { data: fixtureBooking(input, durationMinutes), source: "fixture" };
  }
  const data = await apiFetch<Booking>("/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return { data, source: "api" };
}
