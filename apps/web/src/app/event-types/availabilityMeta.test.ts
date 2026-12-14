import { beforeEach, describe, expect, test } from "bun:test";

import {
  DEFAULT_TIMEZONE,
  getAvailabilityExtras,
  setAvailabilityExtras,
  validateOverrides,
} from "./availabilityMeta";

beforeEach(() => {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
    },
  });
});

describe("availabilityMeta", () => {
  test("defaults and persists timezone + overrides", () => {
    expect(getAvailabilityExtras("a").timezone).toBe(DEFAULT_TIMEZONE);
    setAvailabilityExtras("a", {
      timezone: "Europe/Berlin",
      overrides: [{ date: "2026-12-24", kind: "closed", windows: [] }],
    });
    const again = getAvailabilityExtras("a");
    expect(again.timezone).toBe("Europe/Berlin");
    expect(again.overrides).toHaveLength(1);
  });

  test("validateOverrides catches bad custom window", () => {
    expect(
      validateOverrides([
        { date: "2026-01-01", kind: "custom", windows: [{ start: "17:00", end: "09:00" }] },
      ]),
    ).toMatch(/Ende/);
  });
});
