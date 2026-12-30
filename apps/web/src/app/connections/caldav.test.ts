import { describe, expect, test } from "bun:test";

import {
  isHttpUrl,
  mockDiscoverCalendars,
  nextcloudDavUrl,
  nextcloudUrlPlaceholder,
} from "./caldav";

describe("nextcloudDavUrl", () => {
  test("appends remote.php/dav", () => {
    expect(nextcloudDavUrl("https://cloud.example.com")).toBe(
      "https://cloud.example.com/remote.php/dav",
    );
    expect(nextcloudDavUrl("https://cloud.example.com/")).toBe(
      "https://cloud.example.com/remote.php/dav",
    );
  });

  test("idempotent when suffix present", () => {
    expect(nextcloudDavUrl("https://cloud.example.com/remote.php/dav")).toBe(
      "https://cloud.example.com/remote.php/dav",
    );
    expect(nextcloudDavUrl("https://cloud.example.com/remote.php/dav/")).toBe(
      "https://cloud.example.com/remote.php/dav",
    );
  });
});

describe("isHttpUrl", () => {
  test("accepts http(s)", () => {
    expect(isHttpUrl("https://x.test/a")).toBe(true);
    expect(isHttpUrl("http://x.test")).toBe(true);
    expect(isHttpUrl("ftp://x.test")).toBe(false);
    expect(isHttpUrl("not-a-url")).toBe(false);
  });
});

describe("mockDiscoverCalendars", () => {
  test("nextcloud returns several calendars", () => {
    const list = mockDiscoverCalendars("nextcloud", "ada");
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(nextcloudUrlPlaceholder()).toContain("remote.php/dav");
  });
});
