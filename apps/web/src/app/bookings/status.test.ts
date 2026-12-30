import { describe, expect, test } from "bun:test";

import { bookingBucket, filterByBucket } from "./status";
import type { HostBooking } from "./types";

function booking(partial: Partial<HostBooking> & Pick<HostBooking, "id" | "start" | "status">): HostBooking {
  return {
    event_type_slug: "x",
    event_type_title: "X",
    end: partial.start,
    guest_name: "G",
    guest_email: "g@example.com",
    notes: "",
    answers: {},
    trainer_name: null,
    created_at: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("bookingBucket", () => {
  const now = Date.parse("2026-12-14T12:00:00.000Z");

  test("cancelled wins over time", () => {
    expect(
      bookingBucket(
        booking({ id: "1", start: "2026-12-20T10:00:00.000Z", status: "cancelled" }),
        now,
      ),
    ).toBe("cancelled");
  });

  test("upcoming vs past", () => {
    expect(
      bookingBucket(
        booking({ id: "2", start: "2026-12-15T10:00:00.000Z", status: "confirmed" }),
        now,
      ),
    ).toBe("upcoming");
    expect(
      bookingBucket(
        booking({ id: "3", start: "2026-12-10T10:00:00.000Z", status: "confirmed" }),
        now,
      ),
    ).toBe("past");
  });
});

describe("filterByBucket", () => {
  test("sorts upcoming ascending", () => {
    const now = Date.parse("2026-12-14T12:00:00.000Z");
    const items = [
      booking({ id: "b", start: "2026-12-20T10:00:00.000Z", status: "confirmed" }),
      booking({ id: "a", start: "2026-12-16T10:00:00.000Z", status: "confirmed" }),
      booking({ id: "c", start: "2026-12-10T10:00:00.000Z", status: "confirmed" }),
    ];
    expect(filterByBucket(items, "upcoming", now).map((b) => b.id)).toEqual(["a", "b"]);
  });
});
