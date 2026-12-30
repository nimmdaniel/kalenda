import { beforeEach, describe, expect, test } from "bun:test";

import {
  defaultBranding,
  formatConfirmDescription,
  loadBranding,
  mergeBranding,
  normalizeBranding,
  persistBrandingMock,
  saveBranding,
} from "./branding";

describe("defaultBranding", () => {
  test("falls back to Quiet Desk defaults without env", () => {
    const b = defaultBranding();
    expect(b.name.length).toBeGreaterThan(0);
    expect(b.primary).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(b.showPoweredBy).toBe(true);
    expect(b.confirmCta.length).toBeGreaterThan(0);
  });
});

describe("normalizeBranding", () => {
  test("fills missing Epic-6 fields from defaults", () => {
    const b = normalizeBranding({ name: "Vital", primary: "#112233" });
    expect(b.name).toBe("Vital");
    expect(b.primary).toBe("#112233");
    expect(b.accent).toMatch(/^#/);
    expect(b.font).toBe("system");
    expect(b.showPoweredBy).toBe(true);
  });

  test("rejects bad hex", () => {
    const b = normalizeBranding({ primary: "red", accent: "nope" });
    expect(b.primary).toBe(defaultBranding().primary);
  });
});

describe("merge + persist", () => {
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

  test("partial save keeps confirmation texts", async () => {
    saveBranding({
      ...defaultBranding(),
      confirmTitle: "Gebucht!",
      showPoweredBy: false,
    });
    saveBranding({ name: "Studio X", primary: "#abcdef" });
    const loaded = loadBranding();
    expect(loaded.name).toBe("Studio X");
    expect(loaded.primary).toBe("#abcdef");
    expect(loaded.confirmTitle).toBe("Gebucht!");
    expect(loaded.showPoweredBy).toBe(false);
  });

  test("persistBrandingMock writes localStorage", async () => {
    const r = await persistBrandingMock(
      mergeBranding(defaultBranding(), { name: "Mock Host" }),
    );
    expect(r.storage).toBe("localStorage");
    expect(loadBranding().name).toBe("Mock Host");
  });
});

describe("formatConfirmDescription", () => {
  test("replaces placeholders", () => {
    expect(
      formatConfirmDescription("Hi {name} · {email}", {
        name: "Ada",
        email: "ada@example.com",
      }),
    ).toBe("Hi Ada · ada@example.com");
  });
});
