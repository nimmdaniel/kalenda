import { describe, expect, test } from "bun:test";

import { applyAccentColor } from "./accent-tokens";

describe("applyAccentColor", () => {
  test("dark accent prefers light ink", () => {
    const t = applyAccentColor("#1c1714");
    expect(t.accentInk).toMatch(/f8f6f2/i);
    expect(t.contrastRatio).toBeGreaterThan(3);
  });

  test("light accent prefers dark ink", () => {
    const t = applyAccentColor("#f8f6f2");
    expect(t.accentInk).toMatch(/1c1714/i);
  });
});