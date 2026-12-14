import { describe, expect, test } from "bun:test";

import { groupBookingsByDay } from "./groupDays";
import type { HostBooking } from "./types";

const sample = (start: string): HostBooking => ({
  id: start,
  event_type_slug: "demo",
  event_type_title: "Demo",
  start,
  end: start,
  guest_name: "A",
  guest_email: "a@example.com",
  notes: "",
  answers: {},
  status: "confirmed",
  trainer_name: null,
  created_at: start,
});

describe("groupBookingsByDay", () => {
  test("groups by day key", () => {
    const groups = groupBookingsByDay(
      [sample("2026-12-14T10:00:00.000Z"), sample("2026-12-14T11:00:00.000Z")],
      "UTC",
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]!.items).toHaveLength(2);
  });
});