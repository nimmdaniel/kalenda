import { describe, expect, test } from "bun:test";

import { bookingFlowSearchSchema, mergeBookingSearch } from "./bookingSearch";

describe("bookingFlowSearchSchema", () => {
  test("parses day and slot", () => {
    const s = bookingFlowSearchSchema.parse({ day: "2026-12-15", slot: "2026-12-15T09:00:00.000Z" });
    expect(s.day).toBe("2026-12-15");
  });

  test("merge drops undefined keys", () => {
    const m = mergeBookingSearch({ day: "2026-12-15", slot: "x" }, { slot: undefined, token: "abc" });
    expect(m.day).toBe("2026-12-15");
    expect(m.token).toBe("abc");
    expect("slot" in m).toBe(false);
  });
});