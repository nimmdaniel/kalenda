import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import { adminFetch, getStoredToken, listAdminEventTypes } from "../../admin/api";
import { guestTimeZone } from "../../booking/format";

import { formatBookingStart } from "./status";
import type { HostBooking, HostBookingList } from "./types";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function isToday(isoStart: string, timeZone: string, todayKey: string): boolean {
  return new Date(isoStart).toLocaleDateString("en-CA", { timeZone }) === todayKey;
}

export function BookingsHomeSummary() {
  const tz = useMemo(() => guestTimeZone(), []);
  const token = getStoredToken();
  const [today, setToday] = useState<HostBooking[] | null>(null);
  const [weekCount, setWeekCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const todayKey = useMemo(() => new Date().toLocaleDateString("en-CA", { timeZone: tz }), [tz]);

  const load = useCallback(async () => {
    if (!token || token === "fixture-demo") {
      setToday([]);
      setWeekCount(0);
      return;
    }
    try {
      const end = new Date();
      end.setDate(end.getDate() + 7);
      const params = new URLSearchParams({
        status: "upcoming",
        from: isoDate(new Date()),
        to: isoDate(end),
        limit: "100",
      });
      const data = await adminFetch<HostBookingList>(`/admin/bookings?${params}`, token);
      const todays = data.items.filter((b) => isToday(b.start, tz, todayKey));
      setToday(todays);
      setWeekCount(data.items.length);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setToday(null);
      setWeekCount(null);
    }
  }, [token, tz, todayKey]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!token) {
    return (
      <div className="kalenda-panel-muted kalenda-stack-sm">
        <p className="kalenda-title">Heute</p>
        <p className="kalenda-muted">
          Verbinde den Admin-API-Token unter{" "}
          <Link to="/app/bookings" className="kalenda-link">
            Buchungen
          </Link>
          , um Termine hier zu sehen.
        </p>
      </div>
    );
  }

  return (
    <div className="kalenda-stat-grid">
      <div className="kalenda-stat kalenda-stack-sm">
        <p className="kalenda-title">Heute</p>
        {error ? (
          <div className="kalenda-stack-sm" role="alert">
            <p className="kalenda-error">{error}</p>
            <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={() => void load()}>
              Erneut versuchen
            </button>
          </div>
        ) : today === null ? (
          <p className="kalenda-muted">Lade …</p>
        ) : (
          <>
            <p className="kalenda-stat-value">{today.length}</p>
            {today.length === 0 ? (
              <p className="kalenda-muted">Keine Termine heute.</p>
            ) : (
              <ul className="kalenda-list-plain kalenda-stack-sm">
                {today.slice(0, 4).map((b) => (
                  <li key={b.id} className="kalenda-body">
                    {formatBookingStart(b.start, tz)} — {b.guest_name} ({b.event_type_title})
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <Link to="/app/bookings" className="kalenda-stat kalenda-stack-sm">
        <p className="kalenda-title">Nächste 7 Tage</p>
        {weekCount === null ? (
          <p className="kalenda-muted">Lade …</p>
        ) : (
          <>
            <p className="kalenda-stat-value">{weekCount}</p>
            <p className="kalenda-muted">Kommende Buchungen — alle anzeigen</p>
          </>
        )}
      </Link>
    </div>
  );
}

// preload slug for empty states elsewhere (optional export)
export async function fetchPrimaryEventSlug(token: string): Promise<string | null> {
  try {
    const types = await listAdminEventTypes(token);
    const active = types.find((t) => t.active);
    return active?.slug ?? types[0]?.slug ?? null;
  } catch {
    return null;
  }
}