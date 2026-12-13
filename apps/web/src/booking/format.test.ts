import { describe, expect, test } from "bun:test";

import { formatDuration, formatPrice, groupSlotsByDay } from "./format";

describe("formatDuration", () => {
  test("minutes under an hour", () => {
    expect(formatDuration(30)).toBe("30 Min");
  });
  test("whole hours", () => {
    expect(formatDuration(60)).toBe("1 Std");
  });
});

describe("formatPrice", () => {
  test("free", () => {
    expect(formatPrice(null)).toBe("kostenlos");
    expect(formatPrice(0)).toBe("kostenlos");
  });
  test("euros", () => {
    expect(formatPrice(7500)).toMatch(/75/);
  });
});

describe("groupSlotsByDay", () => {
  test("groups by calendar day in the given zone", () => {
    const slots = [
      { start: "2026-12-15T08:00:00.000Z" },
      { start: "2026-12-15T09:00:00.000Z" },
      { start: "2026-12-16T08:00:00.000Z" },
    ];
    const groups = groupSlotsByDay(slots, "UTC");
    expect(groups).toHaveLength(2);
    expect(groups[0]?.day).toBe("2026-12-15");
    expect(groups[0]?.slots).toHaveLength(2);
    expect(groups[1]?.day).toBe("2026-12-16");
  });
});
