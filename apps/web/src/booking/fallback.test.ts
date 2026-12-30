import { describe, expect, test } from "bun:test";

import { fallbackTargets, DEFAULT_FALLBACKS, goToFallback, isOutage, pickFallback } from "./fallback";
import { BookingApiError } from "./types";

const [funnel, cloud] = DEFAULT_FALLBACKS;

describe("booking fallback", () => {
  test("uses the funnel when it answers", async () => {
    expect(await pickFallback(DEFAULT_FALLBACKS, "kalenda.vitalos.at", async () => true)).toBe(funnel);
  });

  test("falls through to Cloud Run when the funnel is dead, without probing the last target", async () => {
    const probed: string[] = [];
    const target = await pickFallback(DEFAULT_FALLBACKS, "kalenda.vitalos.at", async (t) => {
      probed.push(t);
      return false;
    });

    expect(target).toBe(cloud);
    expect(probed).toEqual([funnel]);
  });

  test("never sends a guest to the host it is already on", async () => {
    expect(await pickFallback(DEFAULT_FALLBACKS, "termin.vitalos.at", async () => false)).toBe(funnel);
    expect(await pickFallback([cloud], "termin.vitalos.at")).toBeNull();
  });

  test("only outages trigger it", () => {
    expect(isOutage(new BookingApiError(503, "x"))).toBe(true);
    expect(isOutage(new TypeError("Failed to fetch"))).toBe(true);
    expect(isOutage(new BookingApiError(404, "x"))).toBe(false);
  });

  test("replaces the location on an outage and respects ?nofallback", async () => {
    const seen: string[] = [];
    const location = (search: string) => ({ host: "kalenda.vitalos.at", search, replace: (u: string) => void seen.push(u) });

    expect(await goToFallback(new BookingApiError(500, "x"), location("?nofallback"))).toBe(false);
    expect(await goToFallback(new BookingApiError(404, "x"), location(""))).toBe(false);
    expect(seen).toEqual([]);
  });

  test("an env list overrides the defaults", () => {
    expect(fallbackTargets(" https://a.example/x , https://b.example/y ")).toEqual(["https://a.example/x", "https://b.example/y"]);
    expect(fallbackTargets("")).toEqual(DEFAULT_FALLBACKS);
  });
});
