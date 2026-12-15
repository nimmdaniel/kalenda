import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  createAdminEventType,
  listAdminEventTypes,
  listAdminTrainers,
  updateAdminEventType,
} from "./api";
import { bookingPath, bookingUrl, emptyEventTypeForm } from "./defaults";
import { EventTypeFormFields } from "./EventTypeFormFields";
import { validateEventTypeForm } from "./eventTypeValidate";
import { formatDuration } from "../booking/format";
import type { AdminEventType, AdminEventTypeInput, AdminTrainer } from "./types";
import { AdminApiError } from "./types";

type Props = {
  token: string;
  onUnauthorized: () => void;
};

export function EventTypesPanel({ token, onUnauthorized }: Props) {
  const [items, setItems] = useState<AdminEventType[] | null>(null);
  const [trainers, setTrainers] = useState<AdminTrainer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<AdminEventTypeInput>(emptyEventTypeForm);
  const [editing, setEditing] = useState<AdminEventType | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [flash, setFlash] = useState<AdminEventType | null>(null);
  const [query, setQuery] = useState("");

  const onUnauthorizedSafe = useCallback(
    (err: unknown) => {
      if (err instanceof AdminApiError && err.status === 401) {
        onUnauthorized();
        return true;
      }
      return false;
    },
    [onUnauthorized],
  );

  const load = useCallback(async () => {
    try {
      const [ets, tr] = await Promise.all([
        listAdminEventTypes(token),
        listAdminTrainers(token).catch(() => [] as AdminTrainer[]),
      ]);
      setItems(ets);
      setTrainers(tr);
      setError(null);
    } catch (err) {
      if (onUnauthorizedSafe(err)) return;
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [token, onUnauthorizedSafe]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!items) return null;
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (et) =>
        et.title.toLowerCase().includes(q) || et.slug.toLowerCase().includes(q),
    );
  }, [items, query]);

  function startCreate() {
    setEditing(null);
    setForm(emptyEventTypeForm());
    setSlugTouched(false);
    setFlash(null);
  }

  function startEdit(et: AdminEventType) {
    const { id: _id, ...rest } = et;
    setEditing(et);
    setForm({
      ...rest,
      price_cents: rest.price_cents ?? null,
      weekly_windows: rest.weekly_windows.map((w) => ({ ...w })),
      intake_fields: rest.intake_fields.map((f) => ({
        ...f,
        options: [...f.options],
      })),
      assigned_trainer_ids: [...rest.assigned_trainer_ids],
    });
    setSlugTouched(true);
    setFlash(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFlash(null);

    const payload: AdminEventTypeInput = {
      ...form,
      slug: form.slug.trim(),
      title: form.title.trim(),
      description: form.description.trim(),
      video_link: form.video_link.trim(),
      intake_fields: form.intake_fields.map((f) => ({
        ...f,
        label: f.label.trim(),
        key: f.key.trim(),
        options: f.options.map((o) => o.trim()).filter(Boolean),
      })),
    };

    const invalid = validateEventTypeForm(payload);
    if (invalid) {
      setError(invalid);
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const et = await updateAdminEventType(token, editing.slug, payload);
        setFlash(et);
        startCreate();
        await load();
      } else {
        const et = await createAdminEventType(token, payload);
        setFlash(et);
        startCreate();
        await load();
        await copyLink(et.slug);
      }
    } catch (err) {
      if (onUnauthorizedSafe(err)) return;
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function copyLink(slug: string) {
    const url = bookingUrl(slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug((cur) => (cur === slug ? null : cur)), 2000);
    } catch {
      setError(`Link konnte nicht kopiert werden: ${url}`);
    }
  }

  async function toggleActive(et: AdminEventType) {
    setError(null);
    try {
      const { id: _id, ...rest } = et;
      await updateAdminEventType(token, et.slug, { ...rest, active: !et.active });
      await load();
    } catch (err) {
      if (onUnauthorizedSafe(err)) return;
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  function trainerNames(ids: string[]): string {
    if (ids.length === 0) return "alle aktiven";
    const map = new Map(trainers.map((t) => [t.id, t.name]));
    return ids.map((id) => map.get(id) ?? id.slice(0, 8)).join(", ");
  }

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-headline">Event-Typen</h2>
        <p className="kalenda-muted">
          Anlegen, bearbeiten, Link teilen. Verfügbarkeit und Intake pro Typ.
        </p>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      {flash ? (
        <div className="kalenda-panel kalenda-success kalenda-stack">
          <h3 className="kalenda-title">„{flash.title}“ gespeichert</h3>
          <p className="kalenda-body">
            Buchungslink:{" "}
            <Link to="/daniel/$slug" params={{ slug: flash.slug }}>
              {bookingPath(flash.slug)}
            </Link>
          </p>
          <p className="kalenda-muted">
            {copiedSlug === flash.slug
              ? "In die Zwischenablage kopiert."
              : "Link bei Bedarf kopieren."}
          </p>
          <button
            type="button"
            className="kalenda-btn kalenda-btn-secondary"
            onClick={() => void copyLink(flash.slug)}
          >
            Link kopieren
          </button>
        </div>
      ) : null}

      <div className="kalenda-field">
        <label className="kalenda-label" htmlFor="et-search">
          Suche
        </label>
        <input
          id="et-search"
          className="kalenda-input"
          type="search"
          placeholder="Titel oder Slug …"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </div>

      <div className="kalenda-stack">
        {filtered === null ? (
          <p className="kalenda-muted">Lade …</p>
        ) : items !== null && items.length === 0 ? (
          <p className="kalenda-body">Noch keine Event-Typen. Lege den ersten an.</p>
        ) : filtered.length === 0 ? (
          <p className="kalenda-body">Keine Treffer für „{query.trim()}“.</p>
        ) : (
          filtered.map((et) => (
            <article key={et.id} className="kalenda-panel kalenda-stack-sm">
              <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                <h3 className="kalenda-title">{et.title}</h3>
                <span
                  className={
                    et.active ? "kalenda-status kalenda-status-ok" : "kalenda-status"
                  }
                >
                  {et.active ? "aktiv" : "inaktiv"}
                </span>
              </div>
              <p className="kalenda-muted">
                <span className="kalenda-token">{et.slug}</span>
                {" · "}
                {formatDuration(et.duration_minutes)}
                {et.price_cents
                  ? ` · ${(et.price_cents / 100).toFixed(2)} €`
                  : " · gratis"}
                {" · "}
                {et.weekly_windows.length} Fenster
                {et.intake_fields.length
                  ? ` · ${et.intake_fields.length} Intake`
                  : ""}
              </p>
              <p className="kalenda-muted">Trainer: {trainerNames(et.assigned_trainer_ids)}</p>
              <div className="kalenda-row">
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-primary"
                  onClick={() => void copyLink(et.slug)}
                >
                  {copiedSlug === et.slug ? "Kopiert" : "Link kopieren"}
                </button>
                <Link
                  to="/daniel/$slug"
                  params={{ slug: et.slug }}
                  className="kalenda-btn kalenda-btn-secondary"
                >
                  Öffnen
                </Link>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  onClick={() => startEdit(et)}
                >
                  Bearbeiten
                </button>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  onClick={() => void toggleActive(et)}
                >
                  {et.active ? "Deaktivieren" : "Aktivieren"}
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <form className="kalenda-panel kalenda-stack" onSubmit={save}>
        <h3 className="kalenda-headline">
          {editing ? `Bearbeiten: ${editing.title}` : "Neuer Event-Typ"}
        </h3>
        <EventTypeFormFields
          form={form}
          setForm={setForm}
          slugLocked={Boolean(editing)}
          slugTouched={slugTouched}
          setSlugTouched={setSlugTouched}
          trainers={trainers}
          idPrefix={editing ? "et-edit" : "et-new"}
        />
        <div className="kalenda-row">
          <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={saving}>
            {saving
              ? "Speichert …"
              : editing
                ? "Speichern"
                : "Anlegen und Link kopieren"}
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
