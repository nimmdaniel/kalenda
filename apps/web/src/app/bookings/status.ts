import type { BookingBucket, HostBooking } from "./types";

export function statusLabel(status: string): string {
  switch (status) {
    case "confirmed":
      return "bestätigt";
    case "cancelled":
      return "storniert";
    case "no_show":
      return "no-show";
    case "pending_payment":
      return "Zahlung offen";
    default:
      return status;
  }
}

export function statusClass(status: string): string {
  if (status === "confirmed") return "kalenda-status kalenda-status-ok";
  if (status === "cancelled" || status === "no_show") {
    return "kalenda-status kalenda-status-danger";
  }
  return "kalenda-status";
}

export function bookingBucket(b: HostBooking, now = Date.now()): BookingBucket {
  if (b.status === "cancelled") return "cancelled";
  const start = new Date(b.start).getTime();
  if (Number.isNaN(start) || start < now) return "past";
  return "upcoming";
}

export function filterByBucket(
  items: HostBooking[],
  bucket: BookingBucket,
  now = Date.now(),
): HostBooking[] {
  return items
    .filter((b) => bookingBucket(b, now) === bucket)
    .sort((a, b) => {
      const da = new Date(a.start).getTime();
      const db = new Date(b.start).getTime();
      return bucket === "upcoming" ? da - db : db - da;
    });
}

export function formatBookingStart(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleString("de-AT", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}
