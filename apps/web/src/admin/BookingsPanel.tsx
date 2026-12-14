import { useCallback, useEffect, useState } from "react";

import { adminFetch } from "./api";
import { AdminApiError } from "./types";

type Booking = {
  id: string;
  event_type_slug: string;
  event_type_title: string;
  start: string;
  end: string;
  guest_name: string;
  guest_email: string;
  notes: string;
  answers: Record<string, string>;
  status: string;
  trainer_name: string | null;
  created_at: string;
};

type Props = {
  token: string;
  onUnauthorized: () => void;
};

function statusLabel(status: string): string {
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

function statusClass(status: string): string {
  if (status === "confirmed") return "kalenda-status kalenda-status-ok";
  if (status === "cancelled" || status === "no_show") {
    return "kalenda-status kalenda-status-danger";
  }
  return "kalenda-status";
}

export function BookingsPanel({ token, onUnauthorized }: Props) {
  const [items, setItems] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      setItems(
        await adminFetch<Booking[]>(
          `/admin/bookings${params.size ? `?${params}` : ""}`,
          token,
        ),
      );
      setError(null);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [token, status, dateFrom, dateTo, onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  async function action(id: string, kind: "cancel" | "no-show") {
    setBusyId(id);
    setError(null);
    try {
      await adminFetch<Booking>(`/admin/bookings/${id}/${kind}`, token, {
        method: "POST",
      });
      await load();
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-headline">Buchungen</h2>
        <p className="kalenda-muted">Filter, Storno, No-Show — der tägliche Ops-Blick.</p>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="kalenda-panel kalenda-row" style={{ alignItems: "flex-end" }}>
        <div className="kalenda-field" style={{ minWidth: "9rem" }}>
          <label className="kalenda-label" htmlFor="bk-status">
            Status
          </label>
          <select
            id="bk-status"
            className="kalenda-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">alle</option>
            <option value="confirmed">bestätigt</option>
            <option value="cancelled">storniert</option>
            <option value="no_show">no-show</option>
          </select>
        </div>
        <div className="kalenda-field" style={{ minWidth: "10rem" }}>
          <label className="kalenda-label" htmlFor="bk-from">
            Von
          </label>
          <input
            id="bk-from"
            type="date"
            className="kalenda-input"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </div>
        <div className="kalenda-field" style={{ minWidth: "10rem" }}>
          <label className="kalenda-label" htmlFor="bk-to">
            Bis
          </label>
          <input
            id="bk-to"
            type="date"
            className="kalenda-input"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>
      </div>

      {items === null ? (
        <p className="kalenda-muted">Lade …</p>
      ) : items.length === 0 ? (
        <p className="kalenda-body">Keine Buchungen für diesen Filter.</p>
      ) : (
        <div className="kalenda-stack">
          {items.map((b) => (
            <article key={b.id} className="kalenda-panel kalenda-stack-sm">
              <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                <h3 className="kalenda-title">{b.event_type_title}</h3>
                <span className={statusClass(b.status)}>{statusLabel(b.status)}</span>
              </div>
              <p className="kalenda-body">
                {new Date(b.start).toLocaleString("de-AT", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
              <p className="kalenda-muted">
                {b.guest_name} · {b.guest_email}
                {b.trainer_name ? ` · Trainer: ${b.trainer_name}` : ""}
              </p>
              {b.status === "confirmed" ? (
                <div className="kalenda-row">
                  <button
                    type="button"
                    className="kalenda-btn kalenda-btn-secondary"
                    disabled={busyId === b.id}
                    onClick={() => void action(b.id, "no-show")}
                  >
                    No-Show
                  </button>
                  <button
                    type="button"
                    className="kalenda-btn kalenda-btn-danger"
                    disabled={busyId === b.id}
                    onClick={() => void action(b.id, "cancel")}
                  >
                    Stornieren
                  </button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
