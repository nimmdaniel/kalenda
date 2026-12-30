/** IANA zones for guest booking + host availability editors. */

export function timezoneChoices(browserTz: string): string[] {
  const base = [
    "Europe/Vienna",
    "Europe/Berlin",
    "Europe/Zurich",
    "UTC",
    "Europe/London",
    "America/New_York",
  ];
  if (browserTz && !base.includes(browserTz)) base.unshift(browserTz);
  return [...new Set(base)];
}

export function formatTimezoneLabel(tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat("de-AT", {
      timeZone: tz,
      timeZoneName: "shortOffset",
    }).formatToParts(new Date());
    const offset = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    return offset ? `${tz} (${offset})` : tz;
  } catch {
    return tz;
  }
}
