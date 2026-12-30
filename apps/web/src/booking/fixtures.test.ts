import { describe, expect, test } from "bun:test";

import {
  cancelFixtureBooking,
  fixtureBooking,
  FIXTURE_MANAGE_TOKEN,
  getFixtureBooking,
} from "./fixtures";

describe("fixture booking store", () => {
  test("manage demo token always resolves", () => {
    const b = getFixtureBooking(FIXTURE_MANAGE_TOKEN);
    expect(b?.cancel_token).toBe(FIXTURE_MANAGE_TOKEN);
    expect(b?.status).toBe("confirmed");
    expect(b?.event_type_slug).toBe("erstgespraech");
  });

  test("create then cancel", () => {
    const created = fixtureBooking(
      {
        event_type_slug: "erstgespraech",
        start: new Date("2026-12-20T09:00:00.000Z").toISOString(),
        guest_name: "Test",
        guest_email: "t@example.com",
        notes: "",
        tz: "UTC",
        answers: {},
      },
      30,
    );
    expect(getFixtureBooking(created.cancel_token)?.status).toBe("confirmed");
    const cancelled = cancelFixtureBooking(created.cancel_token);
    expect(cancelled?.status).toBe("cancelled");
    expect(getFixtureBooking(created.cancel_token)?.status).toBe("cancelled");
  });

  test("unknown token is null", () => {
    expect(getFixtureBooking("no-such-token")).toBeNull();
  });
});
