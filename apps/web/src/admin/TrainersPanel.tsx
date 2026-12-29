import { useCallback, useEffect, useMemo, useState } from "react";

import { adminFetch, listAdminEventTypes } from "./api";
import type { AdminEventType, AdminTrainer } from "./types";
import { AdminApiError } from "./types";

type TrainerForm = Omit<AdminTrainer, "id">;

const EMPTY_FORM: TrainerForm = {
  name: "",
  email: "",
  active: true,
  calcurse_data_dir: "",
  gcal_calendar_id: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Props = {
  token: string;
  onUnauthorized: () => void;
};

export function TrainersPanel({ token, onUnauthorized }: Props) {
  const [items, setItems] = useState<AdminTrainer[] | null>(null);
  const [eventTypes, setEventTypes] = useState<AdminEventType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminTrainer | null>(null);
  const [form, setForm] = useState<TrainerForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState<AdminTrainer | null>(null);

  const load = useCallback(async () => {
    try {
      const [trainers, ets] = await Promise.all([
        adminFetch<AdminTrainer[]>("/admin/trainers", token),
        listAdminEventTypes(token).catch(() => [] as AdminEventType[]),
      ]);
      setItems(trainers);
      setEventTypes(ets);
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

  const activeCount = useMemo(
    () => (items ?? []).filter((t) => t.active).length,
    [items],
  );

  const typesByTrainer = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const et of eventTypes) {
      for (const id of et.assigned_trainer_ids) {
        const list = map.get(id) ?? [];
        list.push(et.title);
        map.set(id, list);
      }
    }
    return map;
  }, [eventTypes]);

  function startCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
  }

  function startEdit(t: AdminTrainer) {
    setEditing(t);
    const { id: _id, ...rest } = t;
    setForm(rest);
  }

  function validateForm(): string | null {
    if (!form.name.trim()) return "Name fehlt.";
    if (!EMAIL_RE.test(form.email.trim())) return "E-Mail ist ungültig.";
    return null;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const invalid = validateForm();
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      calcurse_data_dir: form.calcurse_data_dir.trim(),
      gcal_calendar_id: form.gcal_calendar_id.trim(),
    };
    try {
      if (editing) {
        await adminFetch<AdminTrainer>(`/admin/trainers/${editing.id}`, token, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch<AdminTrainer>("/admin/trainers", token, {
          method: "POST",
          body: JSON.stringify(payload),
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

  async function deactivate(t: AdminTrainer) {
    setError(null);
    setConfirmDeactivate(null);
    try {
      await adminFetch<AdminTrainer>(`/admin/trainers/${t.id}`, token, { method: "DELETE" });
      await load();
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function activate(t: AdminTrainer) {
    setError(null);
    try {
      const { id: _id, ...rest } = t;
      await adminFetch<AdminTrainer>(`/admin/trainers/${t.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ ...rest, active: true }),
      });
      await load();
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    }
  }

  function calendarLabel(t: AdminTrainer): string {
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

  function calendarDescription(t: AdminTrainer): string {
    if (t.gcal_calendar_id && t.calcurse_data_dir) {
      return "Bei aktivem Google-Backend werden Google Kalender und dieser calcurse-Ordner geprüft.";
    }
    if (t.gcal_calendar_id) {
      return "Bei aktivem Google-Backend werden Google Kalender und die Instanz-calcurse-Quelle geprüft.";
    }
    if (t.calcurse_data_dir) {
      return "Dieser calcurse-Ordner ersetzt den Instanz-Ordner für diesen Trainer.";
    }
    return "Verwendet die Kalenderquelle der Server-Instanz.";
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

      {items !== null && activeCount === 0 ? (
        <p className="kalenda-error" role="status">
          Kein aktiver Trainer im Pool. Round-Robin und Zuweisungen an Event-Typen greifen nicht,
          bis mindestens einer aktiv ist.
        </p>
      ) : null}

      <div className="kalenda-stack">
        {items === null ? (
          <p className="kalenda-muted">Lade …</p>
        ) : items.length === 0 ? (
          <p className="kalenda-body">Noch keine Trainer. Lege den ersten an.</p>
        ) : (
          items.map((t) => {
            const assigned = typesByTrainer.get(t.id) ?? [];
            return (
              <article key={t.id} className="kalenda-panel kalenda-stack-sm">
                <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                  <h3 className="kalenda-title">{t.name}</h3>
                  <span
                    className={t.active ? "kalenda-status kalenda-status-ok" : "kalenda-status"}
                  >
                    {t.active ? "aktiv" : "inaktiv"}
                  </span>
                </div>
                <p className="kalenda-muted">{t.email}</p>
                <p className="kalenda-token">{calendarLabel(t)}</p>
                <p className="kalenda-muted">{calendarDescription(t)}</p>
                <p className="kalenda-muted">
                  Event-Typen:{" "}
                  {assigned.length === 0
                    ? "keine explizite Zuordnung (leer am Typ = alle Aktiven)"
                    : assigned.join(", ")}
                </p>
                <p className="kalenda-muted">
                  Sync-Status: API liefert keinen Live-Status (Backend #2/#22).
                </p>
                <div className="kalenda-row">
                  <button
                    type="button"
                    className="kalenda-btn kalenda-btn-secondary"
                    onClick={() => startEdit(t)}
                  >
                    Bearbeiten
                  </button>
                  {t.active ? (
                    <button
                      type="button"
                      className="kalenda-btn kalenda-btn-secondary"
                      onClick={() => setConfirmDeactivate(t)}
                    >
                      Deaktivieren
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="kalenda-btn kalenda-btn-secondary"
                      onClick={() => void activate(t)}
                    >
                      Aktivieren
                    </button>
                  )}
                </div>
                {confirmDeactivate?.id === t.id ? (
                  <div className="kalenda-panel-muted kalenda-stack-sm" role="alertdialog">
                    <p className="kalenda-body">
                      „{t.name}“ deaktivieren? Fällt aus dem Round-Robin; bestehende Buchungen
                      bleiben.
                    </p>
                    <div className="kalenda-row">
                      <button
                        type="button"
                        className="kalenda-btn kalenda-btn-danger"
                        onClick={() => void deactivate(t)}
                      >
                        Ja, deaktivieren
                      </button>
                      <button
                        type="button"
                        className="kalenda-btn kalenda-btn-secondary"
                        onClick={() => setConfirmDeactivate(null)}
                      >
                        Abbrechen
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      <form className="kalenda-panel kalenda-stack" onSubmit={save}>
        <h3 className="kalenda-headline">
          {editing ? `Bearbeiten: ${editing.name}` : "Neuer Trainer"}
        </h3>
        <p className="kalenda-muted">
          Diese serverseitige Zuordnung steuert die Verfügbarkeitsprüfung. Google-Kalender-IDs
          werden bei aktivem Google-Backend genutzt; Zugangsdaten bleiben in der Serverumgebung.
        </p>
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
            calcurse-Datenordner
          </label>
          <input
            id="tr-calcurse"
            className="kalenda-input"
            value={form.calcurse_data_dir}
            onChange={(e) => setForm({ ...form, calcurse_data_dir: e.target.value })}
            placeholder="~/.calcurse-trainer1"
          />
          <p className="kalenda-muted">
            Leer = Instanz-Default. Ein eigener Ordner ersetzt für diesen Trainer den
            Instanz-calcurse-Ordner.
          </p>
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="tr-gcal">
            GCal-Kalender-ID
          </label>
          <input
            id="tr-gcal"
            className="kalenda-input"
            value={form.gcal_calendar_id}
            onChange={(e) => setForm({ ...form, gcal_calendar_id: e.target.value })}
            placeholder="primary oder Kalender-ID"
          />
          <p className="kalenda-muted">
            Leer = Instanz-Default. Bei Google-Backend wird diese ID für Free/Busy und
            Buchungseinträge verwendet. Keine Secrets hier eintragen.
          </p>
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
