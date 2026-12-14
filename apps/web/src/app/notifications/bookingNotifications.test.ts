import { beforeEach, describe, expect, test } from "bun:test";

import { notificationStatusesForBooking, shouldShowConfirmationSent } from "./bookingNotifications";
import { defaultEventSettings } from "./defaults";
import { setGlobalEnabled, upsertEventSettings } from "./store";

beforeEach(() => {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    },
  });
});

describe("notificationStatusesForBooking", () => {
  test("confirmation sent + reminders scheduled for future booking", () => {
    upsertEventSettings("erstgespraech", defaultEventSettings("erstgespraech"));
    const start = new Date(Date.now() + 3 * 86_400_000);
    const list = notificationStatusesForBooking("erstgespraech", {
      bookingStartIso: start.toISOString(),
      now: new Date(),
    });
    expect(list.some((n) => n.kind === "confirmation" && n.state === "sent")).toBe(true);
    expect(list.filter((n) => n.kind === "reminder" && n.state === "scheduled").length).toBe(2);
  });

  test("global off skips", () => {
    setGlobalEnabled(false);
    expect(shouldShowConfirmationSent("erstgespraech")).toBe(false);
    const list = notificationStatusesForBooking("erstgespraech", {
      bookingStartIso: new Date().toISOString(),
    });
    expect(list[0]!.state).toBe("skipped");
  });
});
