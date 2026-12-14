import { beforeEach, describe, expect, test } from "bun:test";

import { DEFAULT_META, getEventTypeMeta, setEventTypeMeta } from "./meta";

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

describe("event type meta", () => {
  test("defaults then persists", () => {
    expect(getEventTypeMeta("x")).toEqual(DEFAULT_META);
    setEventTypeMeta("x", { location_type: "phone", color: "#112233" });
    expect(getEventTypeMeta("x")).toEqual({ location_type: "phone", color: "#112233" });
  });
});
