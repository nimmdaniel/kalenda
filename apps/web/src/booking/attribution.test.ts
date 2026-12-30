import { describe, expect, test } from "bun:test";

import { ATTRIBUTION_KEYS, attributionToAnswers } from "./attribution";

describe("attributionToAnswers", () => {
  test("drops empty keys", () => {
    expect(
      attributionToAnswers({
        utm_source: "meta",
        utm_medium: "",
        fbclid: "abc",
      }),
    ).toEqual({ utm_source: "meta", fbclid: "abc" });
  });

  test("known key list is stable", () => {
    expect(ATTRIBUTION_KEYS).toContain("gclid");
    expect(ATTRIBUTION_KEYS).toContain("utm_campaign");
  });
});
