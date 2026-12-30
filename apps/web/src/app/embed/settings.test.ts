import { beforeEach, describe, expect, test } from "bun:test";

import { loadEmbedConfig, normalizeEmbedConfig, saveEmbedConfig } from "./settings";
import { DEFAULT_EMBED } from "./types";

describe("normalizeEmbedConfig", () => {
  test("defaults kind and theme", () => {
    const c = normalizeEmbedConfig({});
    expect(c.kind).toBe("inline");
    expect(c.theme).toBe("auto");
    expect(c.hideHeader).toBe(true);
  });
});

describe("persist", () => {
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

  test("roundtrip", () => {
    saveEmbedConfig({ ...DEFAULT_EMBED, kind: "floating", slug: "x" });
    expect(loadEmbedConfig().kind).toBe("floating");
    expect(loadEmbedConfig().slug).toBe("x");
  });
});
