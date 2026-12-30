/**
 * CalDAV / Nextcloud URL helpers (Epic 8.4).
 * No network — only normalize and template for the add-flow UI.
 */

const NEXTCLOUD_DAV_SUFFIX = "/remote.php/dav";

/** Ensure trailing structure for Nextcloud CalDAV root. */
export function nextcloudDavUrl(base: string): string {
  const trimmed = base.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/\/remote\.php\/dav\/?$/i.test(trimmed)) return trimmed.replace(/\/+$/, "");
  return `${trimmed}${NEXTCLOUD_DAV_SUFFIX}`;
}

/** Placeholder shown in the Nextcloud URL field. */
export function nextcloudUrlPlaceholder(): string {
  return "https://cloud.example.com/remote.php/dav";
}

export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Mock calendar list for a CalDAV/Nextcloud account. */
export function mockDiscoverCalendars(
  provider: "nextcloud" | "caldav",
  username: string,
): { id: string; name: string }[] {
  const who = username.trim() || "user";
  if (provider === "nextcloud") {
    return [
      { id: "personal", name: "Personal" },
      { id: "work", name: "Work" },
      { id: "shared-team", name: "Team (geteilt)" },
    ];
  }
  return [
    { id: "default", name: `${who}@default` },
    { id: "home", name: "Home" },
  ];
}
