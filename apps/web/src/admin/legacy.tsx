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

type Trainer = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  calcurse_data_dir: string;
  gcal_calendar_id: string;
};

async function api<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  return adminFetch<T>(path, token, init);
}

export function BookingsAdmin({ token, onUnauthorized }: { token: string; onUnauthorized: () => void }) {
  const [items, setItems] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      setItems(await api<Booking[]>(`/admin/bookings${params.size ? `?${params}` : ""}`, token));
      setError(null);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    }
  }, [token, status, dateFrom, dateTo, onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  async function action(id: string, kind: "cancel" | "no-show") {
    try {
      await api<Booking>(`/admin/bookings/${id}/${kind}`, token, { method: "POST" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <section className="flex flex-col gap-4">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Status
          <select className="rounded border px-2 py-1" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">alle</option>
            <option value="confirmed">bestätigt</option>
            <option value="cancelled">storniert</option>
            <option value="no_show">no-show</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Von
          <input type="date" className="rounded border px-2 py-1" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Bis
          <input type="date" className="rounded border px-2 py-1" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </label>
      </div>
      {items === null ? (
        <p className="text-sm">Lade…</p>
      ) : items.length === 0 ? (
        <p className="text-sm">Keine Buchungen gefunden.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-1">Start</th>
              <th className="py-1">Typ</th>
              <th className="py-1">Gast</th>
              <th className="py-1">Trainer</th>
              <th className="py-1">Status</th>
              <th className="py-1"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((b) => (
              <tr key={b.id} className="border-b">
                <td className="py-1">{new Date(b.start).toLocaleString("de-AT")}</td>
                <td className="py-1">{b.event_type_title}</td>
                <td className="py-1">
                  {b.guest_name} <span className="text-gray-500">({b.guest_email})</span>
                </td>
                <td className="py-1">{b.trainer_name ?? "—"}</td>
                <td className="py-1">{b.status}</td>
                <td className="py-1 text-right">
                  {b.status === "confirmed" && (
                    <>
                      <button className="mr-2 text-sm underline" onClick={() => void action(b.id, "no-show")}>
                        No-Show
                      </button>
                      <button className="text-sm underline" onClick={() => void action(b.id, "cancel")}>
                        Stornieren
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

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

export function AnalyticsAdmin({ token, onUnauthorized }: { token: string; onUnauthorized: () => void }) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setSummary(await api<AnalyticsSummary>("/admin/analytics/summary", token));
      setError(null);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    }
  }, [token, onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!summary) return <p className="text-sm">Lade…</p>;
  const pct = (x: number) => `${(x * 100).toFixed(1)} %`;
  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm">
        Zeitraum: {summary.date_from} bis {summary.date_to}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(
          [
            ["Aufrufe", summary.total_views],
            ["Bestätigt", summary.total_confirmed],
            ["Storniert", summary.total_cancelled],
            ["No-Shows", summary.total_no_show],
            ["Zahlung offen", summary.total_pending_payment],
            ["Umsatz (bezahlt)", `${(summary.revenue_cents_paid / 100).toFixed(2)} €`],
            ["Conversion", pct(summary.conversion)],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-lg border p-3">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="text-xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b">
            <th className="py-1">Event-Typ</th>
            <th className="py-1">Aufrufe</th>
            <th className="py-1">Bestätigt</th>
            <th className="py-1">Storno</th>
            <th className="py-1">No-Show</th>
            <th className="py-1">Conversion</th>
            <th className="py-1">Umsatz</th>
          </tr>
        </thead>
        <tbody>
          {summary.per_event_type.map((et) => (
            <tr key={et.slug} className="border-b">
              <td className="py-1">{et.title}</td>
              <td className="py-1">{et.views}</td>
              <td className="py-1">{et.confirmed}</td>
              <td className="py-1">{et.cancelled}</td>
              <td className="py-1">{et.no_show}</td>
              <td className="py-1">{pct(et.conversion)}</td>
              <td className="py-1">{(et.revenue_cents_paid / 100).toFixed(2)} €</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const EMPTY_TRAINER_FORM: Omit<Trainer, "id"> = {
  name: "",
  email: "",
  active: true,
  calcurse_data_dir: "",
  gcal_calendar_id: "",
};

export function TrainersAdmin({ token }: { token: string }) {
  const [items, setItems] = useState<Trainer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Trainer | null>(null);
  const [form, setForm] = useState<Omit<Trainer, "id">>(EMPTY_TRAINER_FORM);

  const load = useCallback(async () => {
    try {
      setItems(await api<Trainer[]>("/admin/trainers", token));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  function startCreate() {
    setEditing(null);
    setForm(EMPTY_TRAINER_FORM);
  }

  function startEdit(t: Trainer) {
    setEditing(t);
    const { id: _id, ...rest } = t;
    setForm(rest);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (editing) {
        await api<Trainer>(`/admin/trainers/${editing.id}`, token, { method: "PATCH", body: JSON.stringify(form) });
      } else {
        await api<Trainer>("/admin/trainers", token, { method: "POST", body: JSON.stringify(form) });
      }
      startCreate();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function toggleActive(t: Trainer) {
    try {
      if (t.active) {
        await api<Trainer>(`/admin/trainers/${t.id}`, token, { method: "DELETE" });
      } else {
        const { id: _id, ...rest } = t;
        await api<Trainer>(`/admin/trainers/${t.id}`, token, { method: "PATCH", body: JSON.stringify({ ...rest, active: true }) });
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <section className="flex flex-col gap-6">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Trainer (Round-Robin)</h2>
        {items === null ? (
          <p className="text-sm">Lade…</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-1">Name</th>
                <th className="py-1">E-Mail</th>
                <th className="py-1">Kalender</th>
                <th className="py-1">Status</th>
                <th className="py-1"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((t) => (
                <tr key={t.id} className="border-b">
                  <td className="py-1">{t.name}</td>
                  <td className="py-1">{t.email}</td>
                  <td className="py-1 font-mono text-xs">
                    {t.calcurse_data_dir || t.gcal_calendar_id
                      ? [t.calcurse_data_dir && `calcurse: ${t.calcurse_data_dir}`, t.gcal_calendar_id && `gcal: ${t.gcal_calendar_id}`]
                          .filter(Boolean)
                          .join(" · ")
                      : "instanzweit"}
                  </td>
                  <td className="py-1">{t.active ? "aktiv" : "inaktiv"}</td>
                  <td className="py-1 text-right">
                    <button className="mr-2 text-sm underline" onClick={() => startEdit(t)}>
                      Bearbeiten
                    </button>
                    <button className="text-sm underline" onClick={() => void toggleActive(t)}>
                      {t.active ? "Deaktivieren" : "Aktivieren"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <form onSubmit={save} className="flex flex-col gap-3 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{editing ? `Bearbeiten: ${editing.name}` : "Neuer Trainer"}</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Name
            <input
              className="rounded border px-2 py-1"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            E-Mail
            <input
              type="email"
              className="rounded border px-2 py-1"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            calcurse-Datenordner (leer = instanzweit)
            <input
              className="rounded border px-2 py-1 font-mono text-xs"
              value={form.calcurse_data_dir}
              onChange={(e) => setForm({ ...form, calcurse_data_dir: e.target.value })}
              placeholder="~/.calcurse-trainer1"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            GCal-Kalender-ID (leer = instanzweit)
            <input
              className="rounded border px-2 py-1 font-mono text-xs"
              value={form.gcal_calendar_id}
              onChange={(e) => setForm({ ...form, gcal_calendar_id: e.target.value })}
              placeholder="primary oder Kalender-ID"
            />
          </label>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="rounded bg-black px-3 py-2 text-sm text-white">
            {editing ? "Speichern" : "Anlegen"}
          </button>
          {editing && (
            <button type="button" className="rounded border px-3 py-2 text-sm" onClick={startCreate}>
              Abbrechen
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
