import { beforeEach, describe, expect, test } from "bun:test";

import { defaultEventSettings } from "./defaults";
import {
  ensureEventSettings,
  isEventNotificationsActive,
  loadNotifications,
  setEventEnabled,
  setGlobalEnabled,
  upsertEventSettings,
} from "./store";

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

describe("notifications store", () => {
  test("defaults lazy per event", () => {
    const s = ensureEventSettings(loadNotifications(), "erstgespraech");
    expect(s.reminders).toHaveLength(2);
    expect(s.reminders.map((r) => r.minutesBefore).sort((a, b) => b - a)).toEqual([
      1440, 60,
    ]);
    expect(s.templates.confirmation.subject).toContain("{{event_name}}");
  });

  test("global master switch", () => {
    upsertEventSettings("erstgespraech", defaultEventSettings("erstgespraech"));
    expect(isEventNotificationsActive(loadNotifications(), "erstgespraech")).toBe(true);
    setGlobalEnabled(false);
    expect(isEventNotificationsActive(loadNotifications(), "erstgespraech")).toBe(false);
  });

  test("per-event disable", () => {
    setGlobalEnabled(true);
    setEventEnabled("erstgespraech", false);
    expect(isEventNotificationsActive(loadNotifications(), "erstgespraech")).toBe(false);
  });

  test("custom reminder persists", () => {
    upsertEventSettings("training-60", {
      reminders: [{ id: "r1", minutesBefore: 30, enabled: true }],
    });
    const s = ensureEventSettings(loadNotifications(), "training-60");
    expect(s.reminders).toEqual([{ id: "r1", minutesBefore: 30, enabled: true }]);
  });
});
