import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { adminFetch } from "../../admin/api";
import { formatDateTime } from "../../booking/format";
import type { Booking } from "../../booking/types";

export function GymCheckBookings({ token }: { token: string }) {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setBookings(null);
    setFailed(false);
    void adminFetch<{ items: Booking[] }>("/admin/gym-check/bookings", token, {
      signal: controller.signal,
    }).then(({ items }) => setBookings(items)).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [token]);

  return (
    <section className="kalenda-panel kalenda-stack-sm" aria-labelledby="gym-check-bookings">
      <h2 className="kalenda-headline" id="gym-check-bookings">Kommende Gym-Checks</h2>
      {failed ? (
        <p className="kalenda-error" role="alert">Gym-Checks konnten nicht geladen werden.</p>
      ) : !bookings ? (
        <p className="kalenda-muted" role="status">Gym-Checks werden geladen …</p>
      ) : bookings.length === 0 ? (
        <p className="kalenda-muted">Keine kommenden Gym-Checks.</p>
      ) : (
        <ul className="kalenda-stack-sm">
          {bookings.map((booking) => (
            <li className="kalenda-row" key={booking.id}>
              <span>{formatDateTime(booking.start, "Europe/Vienna")} · {booking.guest_name}</span>
              {booking.status === "pending" ? (
                <span className="kalenda-muted">Kalenderabgleich offen</span>
              ) : (
                <Link to="/t/$token" params={{ token: booking.cancel_token }}>Termin verwalten</Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
