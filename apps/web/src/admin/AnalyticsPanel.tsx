import { useCallback, useEffect, useState } from "react";

import { adminFetch } from "./api";
import { AdminApiError } from "./types";

type EventTypeStats = {
  slug: string;
  title: string;
  views: number;
  confirmed: number;
  cancelled: number;
  no_show: number;
  pending_payment: number;
  revenue_cents_paid: number;
  conversion: number;
};

type AnalyticsSummary = {
  date_from: string;
  date_to: string;
  total_views: number;
  total_confirmed: number;
  total_cancelled: number;
  total_no_show: number;
  total_pending_payment: number;
  revenue_cents_paid: number;
  conversion: number;
  per_event_type: EventTypeStats[];
};

type Props = {
  token: string;
  onUnauthorized: () => void;
};

function pct(x: number): string {
  return `${(x * 100).toFixed(1)} %`;
}

function eur(cents: number): string {
  return `${(cents / 100).toFixed(2)} €`;
}

export function AnalyticsPanel({ token, onUnauthorized }: Props) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setSummary(await adminFetch<AnalyticsSummary>("/admin/analytics/summary", token));
      setError(null);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [token, onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return (
      <section className="kalenda-stack">
        <header className="kalenda-stack-sm">
          <h2 className="kalenda-headline">Analytics</h2>
        </header>
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      </section>
    );
  }

  if (!summary) {
    return (
      <section className="kalenda-stack">
        <header className="kalenda-stack-sm">
          <h2 className="kalenda-headline">Analytics</h2>
        </header>
        <p className="kalenda-muted">Lade …</p>
      </section>
    );
  }

  const stats: Array<[string, string | number]> = [
    ["Aufrufe", summary.total_views],
    ["Bestätigt", summary.total_confirmed],
    ["Storniert", summary.total_cancelled],
    ["No-Shows", summary.total_no_show],
    ["Zahlung offen", summary.total_pending_payment],
    ["Umsatz (bezahlt)", eur(summary.revenue_cents_paid)],
    ["Conversion", pct(summary.conversion)],
  ];

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-headline">Analytics</h2>
        <p className="kalenda-muted">
          Zeitraum: {summary.date_from} bis {summary.date_to}
        </p>
      </header>

      <div className="kalenda-stat-grid">
        {stats.map(([label, value]) => (
          <div key={label} className="kalenda-stat">
            <p className="kalenda-muted">{label}</p>
            <p className="kalenda-stat-value">{value}</p>
          </div>
        ))}
      </div>

      {summary.per_event_type.length === 0 ? (
        <p className="kalenda-body">Noch keine Event-Typ-Daten.</p>
      ) : (
        <div className="kalenda-panel kalenda-table-wrap">
          <table className="kalenda-table">
            <thead>
              <tr>
                <th>Event-Typ</th>
                <th>Aufrufe</th>
                <th>Bestätigt</th>
                <th>Storno</th>
                <th>No-Show</th>
                <th>Conversion</th>
                <th>Umsatz</th>
              </tr>
            </thead>
            <tbody>
              {summary.per_event_type.map((et) => (
                <tr key={et.slug}>
                  <td>{et.title}</td>
                  <td>{et.views}</td>
                  <td>{et.confirmed}</td>
                  <td>{et.cancelled}</td>
                  <td>{et.no_show}</td>
                  <td>{pct(et.conversion)}</td>
                  <td>{eur(et.revenue_cents_paid)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
