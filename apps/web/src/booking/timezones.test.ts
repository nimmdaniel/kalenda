import { describe, expect, test } from "bun:test";

import { formatTimezoneLabel, timezoneChoices } from "./timezones";

describe("timezoneChoices", () => {
  test("prepends browser zone when unknown", () => {
    const zones = timezoneChoices("Asia/Tokyo");
    expect(zones[0]).toBe("Asia/Tokyo");
    expect(zones).toContain("Europe/Vienna");
  });

  test("dedupes known browser zone", () => {
    const zones = timezoneChoices("Europe/Vienna");
    expect(zones.filter((z) => z === "Europe/Vienna")).toHaveLength(1);
  });
});

describe("formatTimezoneLabel", () => {
  test("includes zone id", () => {
    expect(formatTimezoneLabel("UTC")).toContain("UTC");
  });
});
