import { useCallback, useEffect, useMemo, useState } from "react";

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

type CampaignConversion = {
  campaign: string;
  free_bookings: number;
  converted: number;
};

type FollowUpConversion = {
  free_bookings: number;
  converted: number;
  by_campaign: CampaignConversion[];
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

type SortKey =
  | "title"
  | "views"
  | "confirmed"
  | "cancelled"
  | "no_show"
  | "conversion"
  | "revenue_cents_paid";

function pct(x: number): string {
  return `${(x * 100).toFixed(1)} %`;
}

function eur(cents: number): string {
  return `${(cents / 100).toFixed(2)} €`;
}

function defaultRange(): { from: string; to: string } {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 30);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(from), to: iso(to) };
}

export function AnalyticsPanel({ token, onUnauthorized }: Props) {
  const initial = useMemo(() => defaultRange(), []);
  const [dateFrom, setDateFrom] = useState(initial.from);
  const [dateTo, setDateTo] = useState(initial.to);
  const [appliedFrom, setAppliedFrom] = useState(initial.from);
  const [appliedTo, setAppliedTo] = useState(initial.to);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [followUp, setFollowUp] = useState<FollowUpConversion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("confirmed");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (appliedFrom) params.set("date_from", appliedFrom);
      if (appliedTo) params.set("date_to", appliedTo);
      const [nextSummary, nextFollow] = await Promise.all([
        adminFetch<AnalyticsSummary>(`/admin/analytics/summary?${params}`, token),
        adminFetch<FollowUpConversion>(`/admin/analytics/follow-up?${params}`, token),
      ]);
      setSummary(nextSummary);
      setFollowUp(nextFollow);
      setError(null);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setSummary(null);
      setFollowUp(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [token, onUnauthorized, appliedFrom, appliedTo]);

  useEffect(() => {
    void load();
  }, [load]);

  function applyRange(e: React.FormEvent) {
    e.preventDefault();
    setAppliedFrom(dateFrom);
    setAppliedTo(dateTo);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "title" ? "asc" : "desc");
    }
  }

  const rows = useMemo(() => {
    if (!summary) return [];
    const list = [...summary.per_event_type];
    list.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const cmp =
        typeof av === "string" && typeof bv === "string"
          ? av.localeCompare(bv, "de")
          : Number(av) - Number(bv);
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [summary, sortKey, sortDir]);

  const allZero =
    summary !== null &&
    summary.total_views === 0 &&
    summary.total_confirmed === 0 &&
    summary.total_cancelled === 0 &&
    summary.total_no_show === 0 &&
    summary.total_pending_payment === 0 &&
    summary.revenue_cents_paid === 0;

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-headline">Analytics</h2>
        <p className="kalenda-muted">
          Conversion = bestätigte Buchungen / Aufrufe der Verfügbarkeit.
        </p>
      </header>

      <form className="kalenda-panel kalenda-row" style={{ alignItems: "flex-end" }} onSubmit={applyRange}>
        <div className="kalenda-field" style={{ minWidth: "10rem" }}>
          <label className="kalenda-label" htmlFor="an-from">
            Von
          </label>
          <input
            id="an-from"
            type="date"
            className="kalenda-input"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </div>
        <div className="kalenda-field" style={{ minWidth: "10rem" }}>
          <label className="kalenda-label" htmlFor="an-to">
            Bis
          </label>
          <input
            id="an-to"
            type="date"
            className="kalenda-input"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>
        <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={loading}>
          Anwenden
        </button>
        <button
          type="button"
          className="kalenda-btn kalenda-btn-secondary"
          disabled={loading}
          onClick={() => void load()}
        >
          Aktualisieren
        </button>
      </form>

      {error ? (
        <div className="kalenda-stack-sm">
          <p className="kalenda-error" role="alert">
            {error}
          </p>
          <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={() => void load()}>
            Erneut versuchen
          </button>
        </div>
      ) : null}

      {loading && !summary ? <p className="kalenda-muted">Lade …</p> : null}

      {followUp ? (
        <div className="kalenda-panel kalenda-stack-sm">
          <p className="kalenda-title">Gratis zu bezahlt</p>
          <p className="kalenda-body">
            {followUp.converted} von {followUp.free_bookings} Gratis-Terminen haben später eine
            bezahlte Buchung derselben E-Mail.
          </p>
          {followUp.by_campaign.length ? (
            <ul className="kalenda-stack-sm">
              {followUp.by_campaign.map((row) => (
                <li key={row.campaign} className="kalenda-muted">
                  {row.campaign}: {row.converted} von {row.free_bookings}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {summary ? (
        <>
          <p className="kalenda-muted">
            Zeitraum: {summary.date_from} bis {summary.date_to}
            {loading ? " · aktualisiere …" : ""}
          </p>

          {allZero ? (
            <p className="kalenda-body">
              Im gewählten Zeitraum noch keine Aufrufe oder Buchungen — kein Fehler, nur leere
              Daten.
            </p>
          ) : null}

          <div className="kalenda-stat-grid">
            {(
              [
                ["Aufrufe", summary.total_views, "Pageviews der Verfügbarkeit"],
                ["Bestätigt", summary.total_confirmed, "Status confirmed"],
                ["Storniert", summary.total_cancelled, "Status cancelled"],
                ["No-Shows", summary.total_no_show, "Markiert vom Admin"],
                ["Zahlung offen", summary.total_pending_payment, "payment_status pending"],
                ["Umsatz (bezahlt)", eur(summary.revenue_cents_paid), "Summe price_cents bei paid"],
                ["Conversion", pct(summary.conversion), "Bestätigt / Aufrufe"],
              ] as const
            ).map(([label, value, hint]) => (
              <div key={label} className="kalenda-stat">
                <p className="kalenda-muted">{label}</p>
                <p className="kalenda-stat-value">{value}</p>
                <p className="kalenda-muted">{hint}</p>
              </div>
            ))}
          </div>

          {summary.per_event_type.length === 0 ? (
            <p className="kalenda-body">Noch keine Event-Typ-Daten in diesem Fenster.</p>
          ) : (
            <div className="kalenda-panel kalenda-table-wrap">
              <table className="kalenda-table">
                <thead>
                  <tr>
                    {(
                      [
                        ["title", "Event-Typ"],
                        ["views", "Aufrufe"],
                        ["confirmed", "Bestätigt"],
                        ["cancelled", "Storno"],
                        ["no_show", "No-Show"],
                        ["conversion", "Conversion"],
                        ["revenue_cents_paid", "Umsatz"],
                      ] as const
                    ).map(([key, label]) => (
                      <th key={key}>
                        <button
                          type="button"
                          className="kalenda-btn kalenda-btn-secondary"
                          style={{ minHeight: "auto", padding: "0.25rem 0.5rem" }}
                          onClick={() => toggleSort(key)}
                          aria-pressed={sortKey === key}
                        >
                          {label}
                          {sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((et) => (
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

          <p className="kalenda-muted">
            Trend-Charts und Trainer-Breakdown: Summary-API liefert keine Zeitreihe/Trainer-Split
            — Backend unter #29/#66, Frontend wartet.
          </p>
        </>
      ) : null}
    </section>
  );
}
