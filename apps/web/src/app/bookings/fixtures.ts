import type { HostBooking } from "./types";

function atLocal(dayOffset: number, hour: number, minute = 0): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function row(
  partial: Omit<HostBooking, "created_at" | "answers" | "notes" | "trainer_name"> &
    Partial<Pick<HostBooking, "created_at" | "answers" | "notes" | "trainer_name">>,
): HostBooking {
  return {
    notes: "",
    answers: {},
    trainer_name: null,
    created_at: new Date().toISOString(),
    ...partial,
  };
}

/** Demo host bookings spanning upcoming / past / cancelled. */
export function fixtureHostBookings(): HostBooking[] {
  const up1 = atLocal(2, 10);
  const up2 = atLocal(5, 14);
  const past1 = atLocal(-3, 9);
  const past2 = atLocal(-10, 11);
  const cancelled = atLocal(1, 16);

  return [
    row({
      id: "fix-up-1",
      event_type_slug: "erstgespraech",
      event_type_title: "Erstgespräch",
      start: up1.toISOString(),
      end: new Date(up1.getTime() + 30 * 60_000).toISOString(),
      guest_name: "Maria Huber",
      guest_email: "maria@example.com",
      status: "confirmed",
      notes: "Rückruf nach dem Call.",
      answers: { ziel: "Mehr Energie im Alltag" },
    }),
    row({
      id: "fix-up-2",
      event_type_slug: "training-60",
      event_type_title: "Personal Training 60 Min",
      start: up2.toISOString(),
      end: new Date(up2.getTime() + 60 * 60_000).toISOString(),
      guest_name: "Thomas Berger",
      guest_email: "thomas@example.com",
      status: "pending_payment",
      trainer_name: "Daniel",
    }),
    row({
      id: "fix-past-1",
      event_type_slug: "erstgespraech",
      event_type_title: "Erstgespräch",
      start: past1.toISOString(),
      end: new Date(past1.getTime() + 30 * 60_000).toISOString(),
      guest_name: "Alex Gast",
      guest_email: "alex@example.com",
      status: "confirmed",
      coaching_status: "open",
      follow_up_slug: "training-60",
    }),
    row({
      id: "fix-past-2",
      event_type_slug: "training-60",
      event_type_title: "Personal Training 60 Min",
      start: past2.toISOString(),
      end: new Date(past2.getTime() + 60 * 60_000).toISOString(),
      guest_name: "Lisa Mayr",
      guest_email: "lisa@example.com",
      status: "no_show",
    }),
    row({
      id: "fix-cancel-1",
      event_type_slug: "erstgespraech",
      event_type_title: "Erstgespräch",
      start: cancelled.toISOString(),
      end: new Date(cancelled.getTime() + 30 * 60_000).toISOString(),
      guest_name: "Sam Klein",
      guest_email: "sam@example.com",
      status: "cancelled",
      notes: "Vom Gast abgesagt.",
    }),
  ];
}

const STORE_KEY = "kalenda_fixture_host_bookings";

export function loadFixtureHostBookings(): HostBooking[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) {
      const seed = fixtureHostBookings();
      localStorage.setItem(STORE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as HostBooking[];
    return Array.isArray(parsed) ? parsed : fixtureHostBookings();
  } catch {
    return fixtureHostBookings();
  }
}

export function saveFixtureHostBookings(items: HostBooking[]): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(items));
}

export function patchFixtureHostBooking(
  id: string,
  patch: Partial<HostBooking>,
): HostBooking | null {
  const items = loadFixtureHostBookings();
  const idx = items.findIndex((b) => b.id === id);
  if (idx < 0) return null;
  const next = { ...items[idx]!, ...patch };
  items[idx] = next;
  saveFixtureHostBookings(items);
  return next;
}
