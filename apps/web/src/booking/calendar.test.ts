import { describe, expect, test } from "bun:test";

import {
  addMonths,
  buildMonthGrid,
  formatMonthTitle,
  isoDayToUtcDate,
  monthStart,
  parseIsoDay,
  utcDateToIsoDay,
  weekdayLabels,
} from "./calendar";

describe("monthStart", () => {
  test("pads month", () => {
    expect(monthStart(2026, 0)).toBe("2026-01-01");
    expect(monthStart(2026, 11)).toBe("2026-12-01");
  });
});

describe("addMonths", () => {
  test("crosses year", () => {
    expect(addMonths("2026-12-01", 1)).toEqual({ year: 2027, monthIndex: 0 });
    expect(addMonths("2026-01-15", -1)).toEqual({ year: 2025, monthIndex: 11 });
  });
});

describe("buildMonthGrid", () => {
  test("December 2026 starts on Tuesday → one Monday pad", () => {
    // 2026-12-01 is Tuesday
    const cells = buildMonthGrid(2026, 11);
    expect(cells).toHaveLength(42);
    expect(cells[0]).toEqual({ day: null, inMonth: false });
    expect(cells[1]).toEqual({ day: "2026-12-01", inMonth: true });
    expect(cells.find((c) => c.day === "2026-12-31")).toBeTruthy();
  });
});

describe("weekdayLabels", () => {
  test("seven labels Monday-first", () => {
    expect(weekdayLabels()).toHaveLength(7);
  });
});

describe("formatMonthTitle", () => {
  test("includes year", () => {
    expect(formatMonthTitle(2026, 11)).toMatch(/2026/);
  });
});

describe("parseIsoDay", () => {
  test("splits", () => {
    expect(parseIsoDay("2026-12-14")).toEqual({ year: 2026, monthIndex: 11, day: 14 });
  });
});

describe("isoDayToUtcDate", () => {
  test("roundtrips with utcDateToIsoDay", () => {
    const iso = "2026-12-14";
    expect(utcDateToIsoDay(isoDayToUtcDate(iso))).toBe(iso);
  });
});
