import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

type WeeklyWindow = { day: number; start: string; end: string };
type IntakeField = { key: string; label: string; type: "text" | "textarea" | "select"; required: boolean; options: string[] };
type EventType = {
  id: string;
  slug: string;
  title: string;
  description: string;
  duration_minutes: number;
  buffer_minutes: number;
  weekly_windows: WeeklyWindow[];
  min_lead_hours: number;
  max_bookings_per_day: number | null;
  intake_fields: IntakeField[];
  video_link: string;
  assigned_trainer_ids: string[];
  active: boolean;
};
type Trainer = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  calcurse_data_dir: string;
  gcal_calendar_id: string;
};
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

const TOKEN_KEY = "kalenda_admin_token";

function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function api<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new ApiError(res.status, typeof body.detail === "string" ? body.detail : `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

function AdminPage() {
  const [token, setToken] = useState<string | null>(getToken());
  const [tab, setTab] = useState<"eventtypes" | "bookings" | "analytics" | "trainers">("eventtypes");

  if (!token) {
    return (
      <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-4 p-8">
        <h1 className="text-2xl font-semibold">kalenda Admin</h1>
        <LoginForm
          onLogin={(t) => {
            sessionStorage.setItem(TOKEN_KEY, t);
            setToken(t);
          }}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-full max-w-4xl flex-col gap-6 p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">kalenda Admin</h1>
        <button
          className="rounded border px-3 py-1 text-sm"
          onClick={() => {
            sessionStorage.removeItem(TOKEN_KEY);
            setToken(null);
          }}
        >
          Abmelden
        </button>
      </header>
      <nav className="flex gap-2">
        {(
          [
            ["eventtypes", "Event-Typen"],
            ["bookings", "Buchungen"],
            ["analytics", "Analytics"],
            ["trainers", "Trainer"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            className={`rounded border px-3 py-1 text-sm ${tab === key ? "font-semibold" : ""}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "eventtypes" ? (
        <EventTypesAdmin token={token} />
      ) : tab === "bookings" ? (
        <BookingsAdmin token={token} onUnauthorized={() => setToken(null)} />
      ) : tab === "analytics" ? (
        <AnalyticsAdmin token={token} onUnauthorized={() => setToken(null)} />
      ) : (
        <TrainersAdmin token={token} />
      )}
    </main>
  );
}

function LoginForm({ onLogin }: { onLogin: (token: string) => void }) {
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setChecking(true);
    setError(null);
    try {
      await api<unknown>("/admin/eventtypes", token.trim());
      onLogin(token.trim());
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? "Token ungültig." : "Server nicht erreichbar.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Admin-Token
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="rounded border px-3 py-2"
          autoFocus
        />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={checking || !token.trim()} className="rounded bg-black px-3 py-2 text-sm text-white disabled:opacity-50">
        {checking ? "Prüfe…" : "Anmelden"}
      </button>
    </form>
  );
}

const EMPTY_FORM: Omit<EventType, "id"> = {
  slug: "",
  title: "",
  description: "",
  duration_minutes: 60,
  buffer_minutes: 0,
  weekly_windows: [],
  min_lead_hours: 0,
  max_bookings_per_day: null,
  intake_fields: [],
  video_link: "",
  assigned_trainer_ids: [],
  active: true,
};

function EventTypesAdmin({ token }: { token: string }) {
  const [items, setItems] = useState<EventType[] | null>(null);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<EventType | null>(null);
  const [form, setForm] = useState<Omit<EventType, "id">>(EMPTY_FORM);

  const load = useCallback(async () => {
    try {
      const [ets, trs] = await Promise.all([
        api<EventType[]>("/admin/eventtypes", token),
        api<Trainer[]>("/admin/trainers", token).catch(() => [] as Trainer[]),
      ]);
      setItems(ets);
      setTrainers(trs.filter((t) => t.active));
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
    setForm(EMPTY_FORM);
  }

  function startEdit(et: EventType) {
    setEditing(et);
    const { id: _id, ...rest } = et;
    setForm(rest);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (editing) {
        await api<EventType>(`/admin/eventtypes/${editing.slug}`, token, { method: "PATCH", body: JSON.stringify(form) });
      } else {
        await api<EventType>("/admin/eventtypes", token, { method: "POST", body: JSON.stringify(form) });
      }
      startCreate();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function toggleActive(et: EventType) {
    try {
      const { id: _id, ...rest } = et;
      await api<EventType>(`/admin/eventtypes/${et.slug}`, token, {
        method: "PATCH",
        body: JSON.stringify({ ...rest, active: !et.active }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <section className="flex flex-col gap-6">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Event-Typen</h2>
        {items === null ? (
          <p className="text-sm">Lade…</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-1">Slug</th>
                <th className="py-1">Titel</th>
                <th className="py-1">Dauer</th>
                <th className="py-1">Status</th>
                <th className="py-1"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((et) => (
                <tr key={et.id} className="border-b">
                  <td className="py-1 font-mono">{et.slug}</td>
                  <td className="py-1">{et.title}</td>
                  <td className="py-1">{et.duration_minutes} min</td>
                  <td className="py-1">{et.active ? "aktiv" : "inaktiv"}</td>
                  <td className="py-1 text-right">
                    <button className="mr-2 text-sm underline" onClick={() => startEdit(et)}>
                      Bearbeiten
                    </button>
                    <button className="text-sm underline" onClick={() => void toggleActive(et)}>
                      {et.active ? "Deaktivieren" : "Aktivieren"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <form onSubmit={save} className="flex flex-col gap-3 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{editing ? `Bearbeiten: ${editing.slug}` : "Neuer Event-Typ"}</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Slug
            <input
              className="rounded border px-2 py-1 disabled:opacity-50"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              required
              disabled={editing !== null}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Titel
            <input
              className="rounded border px-2 py-1"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Dauer (Min)
            <input
              type="number"
              className="rounded border px-2 py-1"
              value={form.duration_minutes}
              onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Puffer (Min)
            <input
              type="number"
              className="rounded border px-2 py-1"
              value={form.buffer_minutes}
              onChange={(e) => setForm({ ...form, buffer_minutes: Number(e.target.value) })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Mindestvorlauf (h)
            <input
              type="number"
              className="rounded border px-2 py-1"
              value={form.min_lead_hours}
              onChange={(e) => setForm({ ...form, min_lead_hours: Number(e.target.value) })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Max. Buchungen/Tag (leer = ∞)
            <input
              type="number"
              className="rounded border px-2 py-1"
              value={form.max_bookings_per_day ?? ""}
              onChange={(e) => setForm({ ...form, max_bookings_per_day: e.target.value === "" ? null : Number(e.target.value) })}
            />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Beschreibung
          <textarea
            className="rounded border px-2 py-1"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Wochenfenster (JSON; day 0=Mo, start/end als HH:MM)
          <textarea
            className="rounded border px-2 py-1 font-mono text-xs"
            value={JSON.stringify(form.weekly_windows)}
            onChange={(e) => {
              try {
                setForm({ ...form, weekly_windows: JSON.parse(e.target.value) as WeeklyWindow[] });
              } catch {
                /* keep last valid */
              }
            }}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Video-Link (leer = globaler Provider aus .env)
          <input
            className="rounded border px-2 py-1"
            value={form.video_link}
            onChange={(e) => setForm({ ...form, video_link: e.target.value })}
            placeholder="https://meet.google.com/… oder wa.me/…"
          />
        </label>
        <div className="flex flex-col gap-1 text-sm">
          Trainer (leer = alle aktiven, Round-Robin)
          <div className="flex flex-wrap gap-3">
            {trainers.map((t) => (
              <label key={t.id} className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={form.assigned_trainer_ids.includes(t.id)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      assigned_trainer_ids: e.target.checked
                        ? [...form.assigned_trainer_ids, t.id]
                        : form.assigned_trainer_ids.filter((id) => id !== t.id),
                    })
                  }
                />
                {t.name}
              </label>
            ))}
            {trainers.length === 0 && <span className="text-xs opacity-60">Noch keine Trainer angelegt (Tab „Trainer“)</span>}
          </div>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Intake-Fragen (JSON)
          <textarea
            className="rounded border px-2 py-1 font-mono text-xs"
            value={JSON.stringify(form.intake_fields)}
            onChange={(e) => {
              try {
                setForm({ ...form, intake_fields: JSON.parse(e.target.value) as IntakeField[] });
              } catch {
                /* keep last valid */
              }
            }}
          />
        </label>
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

function BookingsAdmin({ token, onUnauthorized }: { token: string; onUnauthorized: () => void }) {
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
      if (err instanceof ApiError && err.status === 401) onUnauthorized();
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

function AnalyticsAdmin({ token, onUnauthorized }: { token: string; onUnauthorized: () => void }) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setSummary(await api<AnalyticsSummary>("/admin/analytics/summary", token));
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) onUnauthorized();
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

function TrainersAdmin({ token }: { token: string }) {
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
