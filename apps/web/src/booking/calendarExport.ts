import { apiOrigin } from "../api-origin";
import { env } from "../env";

/** Google Calendar „template“ link for a confirmed booking. */
export function googleCalendarUrl(opts: {
  title: string;
  startIso: string;
  endIso: string;
  details: string;
  location: string;
}): string {
  const fmt = (iso: string) => {
    const d = new Date(iso);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    const h = String(d.getUTCHours()).padStart(2, "0");
    const min = String(d.getUTCMinutes()).padStart(2, "0");
    const s = String(d.getUTCSeconds()).padStart(2, "0");
    return `${y}${m}${day}T${h}${min}${s}Z`;
  };
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: opts.title,
    dates: `${fmt(opts.startIso)}/${fmt(opts.endIso)}`,
    details: opts.details,
    location: opts.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function icsDownloadUrl(publicToken: string): string {
  return `${apiOrigin(env.VITE_API_URL)}/api/public/bookings/${encodeURIComponent(publicToken)}/ics`;
}