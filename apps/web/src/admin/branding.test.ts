import { describe, expect, test } from "bun:test";

import { defaultBranding } from "./branding";

describe("defaultBranding", () => {
  test("falls back to Quiet Desk defaults without env", () => {
    const b = defaultBranding();
    expect(b.name.length).toBeGreaterThan(0);
    expect(b.primary).toMatch(/^#[0-9a-fA-F]{6}$/);
  });
});
