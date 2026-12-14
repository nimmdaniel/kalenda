import { describe, expect, test } from "bun:test";

/** Mirrors BookingsPage rule: empty-state vs filter-empty. */
function showShareEmpty(count: number, bucket: string, filtersActive: boolean): boolean {
  return count === 0 && bucket === "upcoming" && !filtersActive;
}

describe("showShareEmpty", () => {
  test("upcoming without filters", () => {
    expect(showShareEmpty(0, "upcoming", false)).toBe(true);
    expect(showShareEmpty(0, "upcoming", true)).toBe(false);
    expect(showShareEmpty(0, "past", false)).toBe(false);
  });
});