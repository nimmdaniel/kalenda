import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

import {
  createAdminEventType,
  listAdminEventTypes,
  updateAdminEventType,
} from "./api";
import { bookingPath, bookingUrl, emptyEventTypeForm } from "./defaults";
import { formatDuration } from "../booking/format";
import { slugify } from "./slug";
import type { AdminEventType, AdminEventTypeInput } from "./types";
import { AdminApiError } from "./types";

type Props = {
  token: string;
  onUnauthorized: () => void;
};

export function EventTypesPanel({ token, onUnauthorized }: Props) {
  const [items, setItems] = useState<AdminEventType[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<AdminEventTypeInput>(emptyEventTypeForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [created, setCreated] = useState<AdminEventType | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await listAdminEventTypes(token));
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

  function onTitleChange(title: string) {
    setForm((prev) => ({
      ...prev,
      title,
      slug: slugTouched ? prev.slug : slugify(title),
    }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setCreated(null);
    try {
      const payload: AdminEventTypeInput = {
        ...form,
        slug: form.slug.trim() || slugify(form.title),
        title: form.title.trim(),
      };
      const et = await createAdminEventType(token, payload);
      setCreated(et);
      setForm(emptyEventTypeForm());
      setSlugTouched(false);
      await load();
      await copyLink(et.slug);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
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
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-headline">Event-Typen</h2>
        <p className="kalenda-muted">
          Anlegen, Link teilen. Mo–Fr 09–17 ist der Standard — später verfeinern.
        </p>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      {created ? (
        <div className="kalenda-panel kalenda-success kalenda-stack">
          <h3 className="kalenda-title">„{created.title}“ ist live</h3>
          <p className="kalenda-body">
            Buchungslink:{" "}
            <Link to="/b/$slug" params={{ slug: created.slug }}>
              {bookingPath(created.slug)}
            </Link>
          </p>
          <p className="kalenda-muted">
            {copiedSlug === created.slug
              ? "In die Zwischenablage kopiert."
              : "Link noch einmal kopieren, falls nötig."}
          </p>
          <button
            type="button"
            className="kalenda-btn kalenda-btn-secondary"
            onClick={() => void copyLink(created.slug)}
          >
            Link kopieren
          </button>
        </div>
      ) : null}

      <div className="kalenda-stack">
        {items === null ? (
          <p className="kalenda-muted">Lade …</p>
        ) : items.length === 0 ? (
          <p className="kalenda-body">Noch keine Event-Typen. Lege den ersten an.</p>
        ) : (
          items.map((et) => (
            <article key={et.id} className="kalenda-panel kalenda-stack-sm">
              <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                <h3 className="kalenda-title">{et.title}</h3>
                <span className="kalenda-meta">{et.active ? "aktiv" : "inaktiv"}</span>
              </div>
              <p className="kalenda-muted">
                <span className="kalenda-token">{et.slug}</span>
                {" · "}
                {formatDuration(et.duration_minutes)}
              </p>
              <div className="kalenda-row">
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-primary"
                  onClick={() => void copyLink(et.slug)}
                >
                  {copiedSlug === et.slug ? "Kopiert" : "Link kopieren"}
                </button>
                <Link
                  to="/b/$slug"
                  params={{ slug: et.slug }}
                  className="kalenda-btn kalenda-btn-secondary"
                >
                  Öffnen
                </Link>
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
        <h3 className="kalenda-headline">Neuer Event-Typ</h3>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="et-title">
            Titel
          </label>
          <input
            id="et-title"
            className="kalenda-input"
            required
            value={form.title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Erstgespräch"
          />
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="et-slug">
            Slug (URL)
          </label>
          <input
            id="et-slug"
            className="kalenda-input"
            required
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true);
              setForm({ ...form, slug: slugify(e.target.value) || e.target.value });
            }}
            placeholder="erstgespraech"
          />
          <p className="kalenda-muted">Wird zu {bookingPath(form.slug || "…")}</p>
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="et-duration">
            Dauer (Minuten)
          </label>
          <input
            id="et-duration"
            className="kalenda-input"
            type="number"
            min={5}
            step={5}
            required
            value={form.duration_minutes}
            onChange={(e) =>
              setForm({ ...form, duration_minutes: Number(e.target.value) || 30 })
            }
          />
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="et-desc">
            Beschreibung (optional)
          </label>
          <textarea
            id="et-desc"
            className="kalenda-textarea"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <p className="kalenda-muted">Verfügbarkeit: Mo–Fr 09:00–17:00 (Standard).</p>
        <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={saving}>
          {saving ? "Wird angelegt …" : "Anlegen und Link kopieren"}
        </button>
      </form>
    </section>
  );
}
