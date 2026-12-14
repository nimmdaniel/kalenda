import { useCallback, useEffect, useState } from "react";

import { adminFetch } from "./api";
import { AdminApiError } from "./types";

type Trainer = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  calcurse_data_dir: string;
  gcal_calendar_id: string;
};

type TrainerForm = Omit<Trainer, "id">;

const EMPTY_FORM: TrainerForm = {
  name: "",
  email: "",
  active: true,
  calcurse_data_dir: "",
  gcal_calendar_id: "",
};

type Props = {
  token: string;
  onUnauthorized: () => void;
};

export function TrainersPanel({ token, onUnauthorized }: Props) {
  const [items, setItems] = useState<Trainer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Trainer | null>(null);
  const [form, setForm] = useState<TrainerForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await adminFetch<Trainer[]>("/admin/trainers", token));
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

  function startCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
  }

  function startEdit(t: Trainer) {
    setEditing(t);
    const { id: _id, ...rest } = t;
    setForm(rest);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await adminFetch<Trainer>(`/admin/trainers/${editing.id}`, token, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
      } else {
        await adminFetch<Trainer>("/admin/trainers", token, {
          method: "POST",
          body: JSON.stringify(form),
        });
      }
      startCreate();
      await load();
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(t: Trainer) {
    setError(null);
    try {
      if (t.active) {
        await adminFetch<Trainer>(`/admin/trainers/${t.id}`, token, { method: "DELETE" });
      } else {
        const { id: _id, ...rest } = t;
        await adminFetch<Trainer>(`/admin/trainers/${t.id}`, token, {
          method: "PATCH",
          body: JSON.stringify({ ...rest, active: true }),
        });
      }
      await load();
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    }
  }

  function calendarLabel(t: Trainer): string {
    if (t.calcurse_data_dir || t.gcal_calendar_id) {
      return [
        t.calcurse_data_dir && `calcurse: ${t.calcurse_data_dir}`,
        t.gcal_calendar_id && `gcal: ${t.gcal_calendar_id}`,
      ]
        .filter(Boolean)
        .join(" · ");
    }
    return "instanzweit";
  }

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-headline">Trainer</h2>
        <p className="kalenda-muted">Round-Robin-Pool und Kalender-Zuordnung.</p>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="kalenda-stack">
        {items === null ? (
          <p className="kalenda-muted">Lade …</p>
        ) : items.length === 0 ? (
          <p className="kalenda-body">Noch keine Trainer. Lege den ersten an.</p>
        ) : (
          items.map((t) => (
            <article key={t.id} className="kalenda-panel kalenda-stack-sm">
              <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                <h3 className="kalenda-title">{t.name}</h3>
                <span className={t.active ? "kalenda-status kalenda-status-ok" : "kalenda-status"}>
                  {t.active ? "aktiv" : "inaktiv"}
                </span>
              </div>
              <p className="kalenda-muted">{t.email}</p>
              <p className="kalenda-token">{calendarLabel(t)}</p>
              <div className="kalenda-row">
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  onClick={() => startEdit(t)}
                >
                  Bearbeiten
                </button>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  onClick={() => void toggleActive(t)}
                >
                  {t.active ? "Deaktivieren" : "Aktivieren"}
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <form className="kalenda-panel kalenda-stack" onSubmit={save}>
        <h3 className="kalenda-headline">
          {editing ? `Bearbeiten: ${editing.name}` : "Neuer Trainer"}
        </h3>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="tr-name">
            Name
          </label>
          <input
            id="tr-name"
            className="kalenda-input"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="tr-email">
            E-Mail
          </label>
          <input
            id="tr-email"
            type="email"
            className="kalenda-input"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="tr-calcurse">
            calcurse-Datenordner (leer = instanzweit)
          </label>
          <input
            id="tr-calcurse"
            className="kalenda-input"
            value={form.calcurse_data_dir}
            onChange={(e) => setForm({ ...form, calcurse_data_dir: e.target.value })}
            placeholder="~/.calcurse-trainer1"
          />
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="tr-gcal">
            GCal-Kalender-ID (leer = instanzweit)
          </label>
          <input
            id="tr-gcal"
            className="kalenda-input"
            value={form.gcal_calendar_id}
            onChange={(e) => setForm({ ...form, gcal_calendar_id: e.target.value })}
            placeholder="primary oder Kalender-ID"
          />
        </div>
        <div className="kalenda-row">
          <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={saving}>
            {saving ? "Speichert …" : editing ? "Speichern" : "Anlegen"}
          </button>
          {editing ? (
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              onClick={startCreate}
            >
              Abbrechen
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
