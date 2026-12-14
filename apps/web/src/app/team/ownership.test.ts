import { beforeEach, describe, expect, test } from "bun:test";

import {
  claimUnownedEventSlugs,
  filterByOwner,
  getEventOwnerId,
  setEventOwnerId,
} from "./ownership";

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

describe("ownership", () => {
  test("set and get event owner", () => {
    setEventOwnerId("erstgespraech", "u1");
    expect(getEventOwnerId("erstgespraech")).toBe("u1");
  });

  test("claim unowned once", () => {
    claimUnownedEventSlugs(["a", "b"], "u1");
    claimUnownedEventSlugs(["a", "b"], "u2");
    expect(getEventOwnerId("a")).toBe("u1");
  });

  test("filter mine vs all", () => {
    setEventOwnerId("mine", "u1");
    setEventOwnerId("theirs", "u2");
    const items = [{ slug: "mine" }, { slug: "theirs" }, { slug: "legacy" }];
    const mine = filterByOwner(items, {
      mode: "mine",
      role: "host",
      userId: "u1",
      ownerOf: (i) => getEventOwnerId(i.slug),
    });
    expect(mine.map((i) => i.slug).sort()).toEqual(["legacy", "mine"]);
    const all = filterByOwner(items, {
      mode: "all",
      role: "admin",
      userId: "u1",
      ownerOf: (i) => getEventOwnerId(i.slug),
    });
    expect(all).toHaveLength(3);
  });
});
