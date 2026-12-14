import { describe, expect, test } from "bun:test";

import { validateGuestForm } from "./bookingFormSchema";

describe("validateGuestForm", () => {
  test("requires privacy", () => {
    const r = validateGuestForm(
      {
        guest_name: "Anna",
        guest_email: "a@example.com",
        guest_phone: "",
        guest_note: "",
        privacy_accepted: false,
        website: "",
      },
      { phoneRequired: false },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fieldErrors.privacy_accepted).toBeTruthy();
  });

  test("requires phone when configured", () => {
    const r = validateGuestForm(
      {
        guest_name: "Anna",
        guest_email: "a@example.com",
        guest_phone: "",
        guest_note: "",
        privacy_accepted: true,
        website: "",
      },
      { phoneRequired: true },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fieldErrors.guest_phone).toBeTruthy();
  });
});