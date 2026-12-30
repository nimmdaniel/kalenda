import { describe, expect, test } from "bun:test";

import { emptyEventTypeForm } from "./defaults";
import { centsToEurosInput, eurosToCents, validateEventTypeForm, windowIsValid } from "./eventTypeValidate";

describe("windowIsValid", () => {
  test("requires end after start", () => {
    expect(windowIsValid({ day: 0, start: "09:00", end: "17:00" })).toBe(true);
    expect(windowIsValid({ day: 0, start: "17:00", end: "09:00" })).toBe(false);
    expect(windowIsValid({ day: 0, start: "09:00", end: "09:00" })).toBe(false);
  });
});

describe("validateEventTypeForm", () => {
  test("default form is valid", () => {
    const form = emptyEventTypeForm();
    form.title = "Erstgespräch";
    form.slug = "erstgespraech";
    expect(validateEventTypeForm(form)).toBeNull();
  });

  test("rejects empty windows", () => {
    const form = emptyEventTypeForm();
    form.title = "X";
    form.slug = "x";
    form.weekly_windows = [];
    expect(validateEventTypeForm(form)).toMatch(/Fenster/i);
  });

  test("rejects select without options", () => {
    const form = emptyEventTypeForm();
    form.title = "X";
    form.slug = "x";
    form.intake_fields = [
      { key: "ziel", label: "Ziel", type: "select", required: false, options: [] },
    ];
    expect(validateEventTypeForm(form)).toMatch(/Option/i);
  });
});

describe("eurosToCents", () => {
  test("parses de and en decimals", () => {
    expect(eurosToCents("12,50")).toBe(1250);
    expect(eurosToCents("12.5")).toBe(1250);
    expect(eurosToCents("")).toBeNull();
  });

  test("round-trips with centsToEurosInput", () => {
    expect(eurosToCents(centsToEurosInput(990))).toBe(990);
  });
});
