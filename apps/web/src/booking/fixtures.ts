import type { HostBrandingPublic } from "../branding/types";
import type { Booking, CreateBookingInput, EventTypePublic, Slot } from "./types";

const FIXTURE_BRANDING: HostBrandingPublic = {
  display_name: "Demo Host",
  subtitle: "",
  logo_url: "",
  accent_color: "#b8956c",
  privacy_url: "",
  imprint_url: "",
  footer_text: "",
};

const DEMO: EventTypePublic[] = [
  {
    slug: "erstgespraech",
    title: "Erstgespräch",
    description: "Unverbindliches Kennenlernen: Ziele, Alltag und nächste Schritte.",
    duration_minutes: 30,
    price_cents: null,
    follow_up_slug: "training-60",
    follow_up_title: "Personal Training 60 Min",
    location_kind: "video",
    location_label: "",
    video_hint: "Videocall – Link kommt mit der Bestätigung",
    branding: FIXTURE_BRANDING,
    intake_fields: [
      {
        key: "ziel",
        label: "Was ist dein Hauptziel?",
        type: "textarea",
        required: true,
      },
    ],
  },
  {
    slug: "training-60",
    title: "Personal Training 60 Min",
    description: "1:1-Training vor Ort — Fokus Kraft und Beweglichkeit.",
    duration_minutes: 60,
    price_cents: 7500,
    location_kind: "in_person",
    location_label: "Studio / vor Ort",
    video_hint: "",
    branding: FIXTURE_BRANDING,
    intake_fields: [
      {
        key: "erfahrung",
        label: "Trainingserfahrung",
        type: "select",
        required: true,
        options: ["Anfänger", "Fortgeschritten", "Wiedereinstieg"],
      },
    ],
  },
];

/** Always-available manage-page demo token (no prior booking in this tab). */
export const FIXTURE_MANAGE_TOKEN = "cancel-demo";

const fixtureBookings = new Map<string, Booking>();

function atLocal(dayOffset: number, hour: number, minute = 0): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function slot(start: Date, minutes: number): Slot {
  const end = new Date(start.getTime() + minutes * 60_000);
  return { start: start.toISOString(), end: end.toISOString() };
}

export function fixtureEventTypes(): EventTypePublic[] {
  return DEMO.map((e) => ({ ...e, intake_fields: e.intake_fields?.map((f) => ({ ...f })) }));
}

export function fixtureEventType(slug: string): EventTypePublic | null {
  return fixtureEventTypes().find((e) => e.slug === slug) ?? null;
}

/** Demo availability for the requested number of days (weekdays, mornings and afternoons). */
export function fixtureSlots(slug: string, days = 14): Slot[] {
  const et = fixtureEventType(slug);
  if (!et) return [];
  const duration = et.duration_minutes;
  const out: Slot[] = [];
  for (let day = 1; day <= days; day += 1) {
    const probe = atLocal(day, 12);
    const weekday = probe.getDay();
    if (weekday === 0 || weekday === 6) continue;
    for (const hour of [9, 10, 11, 14, 15, 16]) {
      out.push(slot(atLocal(day, hour), duration));
    }
  }
  return out;
}

function seedManageDemo(): Booking {
  const existing = fixtureBookings.get(FIXTURE_MANAGE_TOKEN);
  if (existing) return existing;
  const start = atLocal(3, 10);
  const booking: Booking = {
    id: "demo-manage",
    start: start.toISOString(),
    end: new Date(start.getTime() + 30 * 60_000).toISOString(),
    guest_name: "Alex Gast",
    guest_email: "alex@example.com",
    status: "confirmed",
    cancel_token: FIXTURE_MANAGE_TOKEN,
    public_token: FIXTURE_MANAGE_TOKEN,
    event_type_slug: "erstgespraech",
    video_url: null,
    payment_status: "none",
    checkout_url: null,
  };
  fixtureBookings.set(FIXTURE_MANAGE_TOKEN, booking);
  return booking;
}

export function fixtureBooking(input: CreateBookingInput, durationMinutes: number): Booking {
  const start = new Date(input.start);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const id = `demo-${crypto.randomUUID().slice(0, 8)}`;
  const booking: Booking = {
    id,
    start: start.toISOString(),
    end: end.toISOString(),
    guest_name: input.guest_name,
    guest_email: input.guest_email,
    status: "confirmed",
    cancel_token: `cancel-${id}`,
    public_token: `cancel-${id}`,
    guest_timezone: input.tz,
    event_type_slug: input.event_type_slug,
    video_url: null,
    payment_status: input.event_type_slug === "training-60" ? "pending" : undefined,
    checkout_url: null,
  };
  fixtureBookings.set(booking.cancel_token, booking);
  return booking;
}

export function getFixtureBooking(token: string): Booking | null {
  if (token === FIXTURE_MANAGE_TOKEN) return seedManageDemo();
  return fixtureBookings.get(token) ?? null;
}

export function cancelFixtureBooking(token: string): Booking | null {
  const current = getFixtureBooking(token);
  if (!current) return null;
  const next: Booking = { ...current, status: "cancelled" };
  fixtureBookings.set(token, next);
  return next;
}
