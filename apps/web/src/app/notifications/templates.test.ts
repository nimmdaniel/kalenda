import { describe, expect, test } from "bun:test";

import { sampleTemplateVars } from "./defaults";
import { formatReminderLabel, previewToHtml, renderTemplate } from "./templates";

describe("renderTemplate", () => {
  test("replaces known vars", () => {
    const out = renderTemplate("Hi {{guest_name}} — {{event_name}}", sampleTemplateVars());
    expect(out).toContain("Alex Gast");
    expect(out).toContain("Erstgespräch");
  });

  test("keeps unknown placeholders", () => {
    expect(renderTemplate("{{nope}}", sampleTemplateVars())).toBe("{{nope}}");
  });
});

describe("previewToHtml", () => {
  test("escapes and bold", () => {
    const html = previewToHtml("A <b> **bold**");
    expect(html).toContain("&lt;b&gt;");
    expect(html).toContain("<strong>bold</strong>");
  });
});

describe("formatReminderLabel", () => {
  test("presets", () => {
    expect(formatReminderLabel(1440)).toBe("24h vorher");
    expect(formatReminderLabel(60)).toBe("1h vorher");
    expect(formatReminderLabel(90)).toBe("90 Min. vorher");
  });
});
