import { describe, expect, test } from "bun:test";

import { annotateSlotsWithConflicts, conflictBannerText } from "./conflictStub";
import type { CalendarConnection } from "./types";

function conn(partial: Partial<CalendarConnection>): CalendarConnection {
  return {
    id: "c1",
    name: "Work",
    provider: "google",
    status: "connected",
    lastSyncAt: new Date().toISOString(),
    lastError: null,
    useForConflictCheck: true,
    availableCalendars: [{ id: "primary", name: "Primary" }],
    selectedCalendars: ["primary"],
    ...partial,
  };
}

describe("annotateSlotsWithConflicts", () => {
  test("no active connection → nothing blocked", () => {
    const start = new Date();
    start.setHours(10, 0, 0, 0);
    const slots = [
      { start: start.toISOString(), end: new Date(start.getTime() + 1800000).toISOString() },
    ];
    const out = annotateSlotsWithConflicts(slots, []);
    expect(out[0]!.blockedByCalendar).toBe(false);
  });

  test("active connection blocks mock busy hours", () => {
    const at = (hour: number) => {
      const d = new Date();
      d.setHours(hour, 0, 0, 0);
      return {
        start: d.toISOString(),
        end: new Date(d.getTime() + 1800000).toISOString(),
      };
    };
    const out = annotateSlotsWithConflicts([at(9), at(10), at(14), at(15)], [
      conn({ name: "GCal" }),
    ]);
    expect(out.map((s) => s.blockedByCalendar)).toEqual([false, true, true, false]);
    expect(out[1]!.blockedBy).toContain("GCal");
    expect(conflictBannerText([conn({ name: "GCal" })])).toContain("GCal");
  });

  test("error status does not block", () => {
    const d = new Date();
    d.setHours(10, 0, 0, 0);
    const slots = [
      { start: d.toISOString(), end: new Date(d.getTime() + 1800000).toISOString() },
    ];
    const out = annotateSlotsWithConflicts(slots, [conn({ status: "error" })]);
    expect(out[0]!.blockedByCalendar).toBe(false);
  });
});
