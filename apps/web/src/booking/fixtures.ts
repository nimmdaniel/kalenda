import type { Booking, CreateBookingInput, EventTypePublic, Slot } from "./types";

const DEMO: EventTypePublic[] = [
  {
    slug: "erstgespraech",
    title: "Erstgespräch",
    description: "Unverbindliches Kennenlernen: Ziele, Alltag und nächste Schritte.",
    duration_minutes: 30,
    price_cents: null,
    location: "Online (Link nach Buchung)",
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
    location: "Studio / vor Ort",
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

/** Fixed demo availability for the next two weeks (weekdays, mornings + afternoons). */
export function fixtureEventTypes(): EventTypePublic[] {
  return DEMO.map((e) => ({ ...e, intake_fields: e.intake_fields?.map((f) => ({ ...f })) }));
}

export function fixtureEventType(slug: string): EventTypePublic | null {
  return fixtureEventTypes().find((e) => e.slug === slug) ?? null;
}

export function fixtureSlots(slug: string): Slot[] {
  const et = fixtureEventType(slug);
  if (!et) return [];
  const duration = et.duration_minutes;
  const out: Slot[] = [];
  for (let day = 1; day <= 14; day += 1) {
    const probe = atLocal(day, 12);
    const weekday = probe.getDay();
    if (weekday === 0 || weekday === 6) continue;
    for (const hour of [9, 10, 11, 14, 15, 16]) {
      out.push(slot(atLocal(day, hour), duration));
    }
  }
  return out;
}

export function fixtureBooking(input: CreateBookingInput, durationMinutes: number): Booking {
  const start = new Date(input.start);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const id = `demo-${crypto.randomUUID().slice(0, 8)}`;
  return {
    id,
    start: start.toISOString(),
    end: end.toISOString(),
    guest_name: input.guest_name,
    guest_email: input.guest_email,
    status: "confirmed",
    cancel_token: `cancel-${id}`,
    video_url: null,
    payment_status: input.event_type_slug === "training-60" ? "pending" : undefined,
    checkout_url: null,
  };
}
