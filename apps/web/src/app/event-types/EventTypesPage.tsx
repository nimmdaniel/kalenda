import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  createAdminEventType,
  getStoredToken,
  listAdminEventTypes,
  storeToken,
  updateAdminEventType,
  verifyAdminToken,
} from "../../admin/api";
import { bookingPath, bookingUrl, emptyEventTypeForm } from "../../admin/defaults";
import { slugify } from "../../admin/slug";
import type { AdminEventType, AdminEventTypeInput, IntakeField } from "../../admin/types";
import { AdminApiError } from "../../admin/types";
import { useAuth } from "../../auth/AuthProvider";
import { formatDuration, formatPrice } from "../../booking/format";
import { ScopeFilter } from "../team/ScopeFilter";
import {
  claimUnownedEventSlugs,
  filterByOwner,
  getEventOwnerId,
  renameEventOwner,
  setEventOwnerId,
  type ScopeMode,
} from "../team/ownership";
import { AvailabilityEditor } from "./AvailabilityEditor";
import {
  IntakeFieldsEditor,
  normalizeIntakeFields,
  validateIntakeFields,
} from "./IntakeFieldsEditor";
import {
  DEFAULT_META,
  LOCATION_LABELS,
  getEventTypeMeta,
  setEventTypeMeta,
  type EventTypeMeta,
  type LocationType,
} from "./meta";


type StatusFilter = "all" | "active" | "inactive";

type FormState = {
  title: string;
  slug: string;
  description: string;
  duration_minutes: number;
  location_type: LocationType;
  location_text: string;
  color: string;
  /** Empty = kostenlos; EUR with comma or dot, e.g. 75 or 75,00 */
  price_eur: string;
  intake_fields: IntakeField[];
  follow_up_slug: string;
  active: boolean;
};

function priceInputFromCents(cents: number | null | undefined): string {
  if (cents == null || cents <= 0) return "";
  const eur = cents / 100;
  return Number.isInteger(eur) ? String(eur) : eur.toFixed(2).replace(".", ",");
}

function centsFromPriceInput(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  const n = Number(t.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

function mapLocationKind(t: LocationType): AdminEventTypeInput["location_kind"] {
  return t;
}

function emptyForm(): FormState {
  return {
    title: "",
    slug: "",
    description: "",
    duration_minutes: 30,
    location_type: DEFAULT_META.location_type,
    location_text: "",
    color: DEFAULT_META.color,
    price_eur: "",
    intake_fields: [],
    follow_up_slug: "",
    active: true,
  };
}

function fromEvent(et: AdminEventType): FormState {
  const meta = getEventTypeMeta(et.slug);
  return {
    title: et.title,
    slug: et.slug,
    description: et.description,
    duration_minutes: et.duration_minutes,
    location_type: et.location_kind ?? meta.location_type,
    location_text: et.location_text ?? "",
    color: meta.color,
    price_eur: priceInputFromCents(et.price_cents),
    intake_fields: et.intake_fields.map((f) => ({
      ...f,
      options: [...f.options],
    })),
    follow_up_slug: et.follow_up_slug ?? "",
    active: et.active,
  };
}

export function EventTypesPage() {
  const { user } = useAuth();
  const [apiToken, setApiToken] = useState<string | null>(() => getStoredToken());
  const [tokenDraft, setTokenDraft] = useState("");
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [tokenChecking, setTokenChecking] = useState(false);

  const [items, setItems] = useState<AdminEventType[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [scope, setScope] = useState<ScopeMode>("mine");
  const [editing, setEditing] = useState<AdminEventType | null>(null);
  const [creating, setCreating] = useState(false);
  const [availabilityFor, setAvailabilityFor] = useState<AdminEventType | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [metaTick, setMetaTick] = useState(0);

  const load = useCallback(async () => {
    if (!apiToken) return;
    try {
      const list = await listAdminEventTypes(apiToken);
      if (user?.id) claimUnownedEventSlugs(
        list.map((e) => e.slug),
        user.id,
      );
      setItems(list);
      setError(null);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        setApiToken(null);
        setError("API-Token ungültig — bitte neu verbinden.");
        return;
      }
      setError(err instanceof Error ? err.message : String(err));
      setItems([]);
    }
  }, [apiToken, user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!items) return null;
    const role = user?.role ?? "host";
    const userId = user?.id ?? "";
    const scoped = filterByOwner(items, {
      mode: scope,
      role,
      userId,
      ownerOf: (et) => getEventOwnerId(et.slug),
    });
    const q = query.trim().toLowerCase();
    return scoped.filter((et) => {
      if (statusFilter === "active" && !et.active) return false;
      if (statusFilter === "inactive" && et.active) return false;
      if (!q) return true;
      return et.title.toLowerCase().includes(q) || et.slug.toLowerCase().includes(q);
    });
  }, [items, query, statusFilter, metaTick, scope, user?.id, user?.role]);


  async function connectToken(e: React.FormEvent) {
    e.preventDefault();
    setTokenChecking(true);
    setTokenError(null);
    try {
      const t = tokenDraft.trim();
      await verifyAdminToken(t);
      storeToken(t);
      setApiToken(t);
    } catch (err) {
      setTokenError(
        err instanceof AdminApiError && err.status === 401
          ? "Token ungültig."
          : "API nicht erreichbar. Lokale API (:3000) starten oder Token prüfen.",
      );
    } finally {
      setTokenChecking(false);
    }
  }

  function startCreate() {
    setAvailabilityFor(null);
    setEditing(null);
    setCreating(true);
    setForm(emptyForm());
    setSlugTouched(false);
    setError(null);
  }

  function startEdit(et: AdminEventType) {
    setAvailabilityFor(null);
    setCreating(false);
    setEditing(et);
    setForm(fromEvent(et));
    setSlugTouched(true);
    setError(null);
  }

  function startAvailability(et: AdminEventType) {
    setCreating(false);
    setEditing(null);
    setAvailabilityFor(et);
    setError(null);
  }

  function cancelForm() {
    setCreating(false);
    setEditing(null);
    setForm(emptyForm());
  }

  async function copyLink(slug: string) {
    const url = bookingUrl(slug);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link kopiert");
    } catch {
      setError(`Link nicht kopierbar: ${url}`);
    }
  }

  async function toggleActive(et: AdminEventType) {
    if (!apiToken) return;
    setError(null);
    try {
      const { id: _id, ...rest } = et;
      await updateAdminEventType(apiToken, et.slug, { ...rest, active: !et.active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!apiToken) return;
    const title = form.title.trim();
    const slug = (form.slug.trim() || slugify(title)).trim();
    if (!title || !slug) {
      setError("Name und Slug sind erforderlich.");
      return;
    }
    if (form.duration_minutes < 5) {
      setError("Dauer mindestens 5 Minuten.");
      return;
    }
    const price_cents = centsFromPriceInput(form.price_eur);
    if (form.price_eur.trim() && price_cents === null) {
      setError("Preis ungültig — leer lassen für kostenlos, sonst z. B. 75 oder 75,00.");
      return;
    }
    const intake_fields = normalizeIntakeFields(form.intake_fields);
    const intakeErr = validateIntakeFields(intake_fields);
    if (intakeErr) {
      setError(intakeErr);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const meta: EventTypeMeta = {
        location_type: form.location_type,
        color: form.color,
      };

      if (editing) {
        const { id: _id, ...rest } = editing;
        const payload: AdminEventTypeInput = {
          ...rest,
          title,
          slug: editing.slug,
          description: form.description.trim(),
          duration_minutes: form.duration_minutes,
          active: form.active,
          location_kind: mapLocationKind(form.location_type),
          location_text: form.location_text?.trim() ?? "",
          price_cents,
          intake_fields,
          follow_up_slug: form.follow_up_slug.trim(),
        };
        await updateAdminEventType(apiToken, editing.slug, payload);
        setEventTypeMeta(editing.slug, meta);
        if (editing.slug !== slug) renameEventOwner(editing.slug, slug);
      } else {
        const base = emptyEventTypeForm();
        const payload: AdminEventTypeInput = {
          ...base,
          title,
          slug,
          description: form.description.trim(),
          duration_minutes: form.duration_minutes,
          active: form.active,
          location_kind: mapLocationKind(form.location_type),
          location_text: form.location_text?.trim() ?? "",
          price_cents,
          intake_fields,
          follow_up_slug: form.follow_up_slug.trim(),
        };
        await createAdminEventType(apiToken, payload);
        setEventTypeMeta(slug, meta);
        if (user?.id) setEventOwnerId(slug, user.id);
        await copyLink(slug);
      }

      setMetaTick((n) => n + 1);
      cancelForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  if (!apiToken) {
    return (
      <section className="kalenda-stack">
        <header className="kalenda-stack-sm">
          <h1 className="kalenda-headline">Event-Typen</h1>
          <p className="kalenda-muted">
            Für CRUD braucht die App den Admin-API-Token (Mock-Login ≠ API-Auth).
          </p>
        </header>
        {tokenError ? (
          <p className="kalenda-error" role="alert">
            {tokenError}
          </p>
        ) : null}
        <form className="kalenda-panel kalenda-stack" onSubmit={connectToken}>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="et-api-token">
              ADMIN_TOKEN
            </label>
            <input
              id="et-api-token"
              className="kalenda-input"
              type="password"
              autoComplete="off"
              value={tokenDraft}
              onChange={(e) => setTokenDraft(e.target.value)}
              required
            />
          </div>
          <button
            type="submit"
            className="kalenda-btn kalenda-btn-primary"
            disabled={tokenChecking || !tokenDraft.trim()}
          >
            {tokenChecking ? "Prüfe …" : "Verbinden"}
          </button>
        </form>
      </section>
    );
  }

  const showForm = creating || editing;

  if (availabilityFor && apiToken) {
    return (
      <AvailabilityEditor
        eventType={availabilityFor}
        apiToken={apiToken}
        onClose={() => setAvailabilityFor(null)}
        onSaved={() => {
          setMetaTick((n) => n + 1);
          void load();
        }}
      />
    );
  }

  return (
    <section className="kalenda-stack">
      <header className="kalenda-row" style={{ justifyContent: "space-between" }}>
        <div className="kalenda-stack-sm">
          <h1 className="kalenda-headline">Event-Typen</h1>
          <p className="kalenda-muted">Anlegen, bearbeiten, Link teilen, aktiv schalten.</p>
        </div>
        {!showForm ? (
          <button type="button" className="kalenda-btn kalenda-btn-primary" onClick={startCreate}>
            Neu anlegen
          </button>
        ) : null}
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      {!showForm ? (
        <div className="kalenda-panel kalenda-stack">
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="et-q">
              Suche
            </label>
            <input
              id="et-q"
              type="search"
              className="kalenda-input"
              placeholder="Name oder Slug …"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
          </div>
          {user ? (
            <ScopeFilter role={user.role} mode={scope} onChange={setScope} />
          ) : null}
          <div className="kalenda-row" role="group" aria-label="Statusfilter">
            {(
              [
                ["all", "Alle"],
                ["active", "Aktiv"],
                ["inactive", "Inaktiv"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={
                  statusFilter === key
                    ? "kalenda-btn kalenda-filter-on"
                    : "kalenda-btn kalenda-btn-secondary"
                }
                aria-pressed={statusFilter === key}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {showForm ? (
        <form className="kalenda-panel kalenda-stack" onSubmit={save}>
          <h2 className="kalenda-title">
            {editing ? `Bearbeiten: ${editing.title}` : "Neuer Event-Typ"}
          </h2>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="et-title">
              Name
            </label>
            <input
              id="et-title"
              className="kalenda-input"
              required
              value={form.title}
              onChange={(e) => {
                const title = e.target.value;
                setForm((f) => ({
                  ...f,
                  title,
                  slug: editing || slugTouched ? f.slug : slugify(title),
                }));
              }}
              placeholder="Erstgespräch"
            />
          </div>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="et-slug">
              Slug
            </label>
            <input
              id="et-slug"
              className="kalenda-input"
              required
              disabled={Boolean(editing)}
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setForm({ ...form, slug: slugify(e.target.value) || e.target.value });
              }}
            />
            <p className="kalenda-muted">
              {editing
                ? `Pfad ${bookingPath(form.slug)} (Slug unveränderlich)`
                : `Wird zu ${bookingPath(form.slug || "…")}`}
            </p>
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
          <div className="kalenda-row" style={{ alignItems: "stretch" }}>
            <div className="kalenda-field" style={{ flex: 1, minWidth: "10rem" }}>
              <label className="kalenda-label" htmlFor="et-price">
                Preis (EUR)
              </label>
              <input
                id="et-price"
                className="kalenda-input"
                type="text"
                inputMode="decimal"
                placeholder="leer = kostenlos"
                value={form.price_eur}
                onChange={(e) => setForm({ ...form, price_eur: e.target.value })}
                style={{ minHeight: "var(--hit-min)" }}
              />
              <p className="kalenda-muted">Nur Anzeige und Auswertung — kein Stripe-Zwang.</p>
            </div>
            <div className="kalenda-field" style={{ flex: 2, minWidth: "12rem" }}>
              <label className="kalenda-label" htmlFor="et-follow-up">
                Folgeangebot (bezahlter Termin)
              </label>
              <select
                id="et-follow-up"
                className="kalenda-select"
                value={form.follow_up_slug}
                onChange={(e) => setForm({ ...form, follow_up_slug: e.target.value })}
                style={{ minHeight: "var(--hit-min)" }}
              >
                <option value="">Keins</option>
                {(items ?? [])
                  .filter((et) => et.slug !== (editing?.slug ?? form.slug))
                  .map((et) => (
                    <option key={et.id} value={et.slug}>
                      {et.title} ({et.slug})
                    </option>
                  ))}
              </select>
              <p className="kalenda-muted">
                Bestätigungsseite verlinkt diesen Termintyp — keine automatische E-Mail.
              </p>
            </div>
          </div>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="et-desc">
              Beschreibung
            </label>
            <textarea
              id="et-desc"
              className="kalenda-textarea"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <IntakeFieldsEditor
            idPrefix="et"
            fields={form.intake_fields}
            onChange={(intake_fields) => setForm({ ...form, intake_fields })}
          />
          <div className="kalenda-row" style={{ alignItems: "stretch" }}>
            <div className="kalenda-field" style={{ flex: 1, minWidth: "10rem" }}>
              <label className="kalenda-label" htmlFor="et-loc">
                Location-Typ
              </label>
              <select
                id="et-loc"
                className="kalenda-select"
                value={form.location_type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    location_type: e.target.value as LocationType,
                  })
                }
              >
                <option value="video">Video</option>
                <option value="phone">Telefon</option>
                <option value="in_person">Vor Ort</option>
              </select>
              <p className="kalenda-muted">Art wird in der API gespeichert; Farbe bleibt lokal.</p>
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="et-location-text">
                Ortsbeschreibung (Gast-Ansicht)
              </label>
              <input
                id="et-location-text"
                className="kalenda-input"
                value={form.location_text}
                onChange={(e) => setForm((f) => ({ ...f, location_text: e.target.value }))}
                placeholder="z. B. Studio oder Adresse"
              />
            </div>
            <div className="kalenda-field" style={{ flex: 1, minWidth: "8rem" }}>
              <label className="kalenda-label" htmlFor="et-color">
                Farbe
              </label>
              <input
                id="et-color"
                className="kalenda-input"
                type="color"
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
              />
            </div>
          </div>
          <label className="kalenda-row">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            <span className="kalenda-label">Aktiv (buchbar)</span>
          </label>
          <div className="kalenda-row">
            <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={saving}>
              {saving ? "Speichert …" : editing ? "Speichern" : "Anlegen und Link kopieren"}
            </button>
            <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={cancelForm}>
              Abbrechen
            </button>
          </div>
        </form>
      ) : null}

      {!showForm && filtered === null ? (
        <p className="kalenda-muted">Lade …</p>
      ) : null}

      {!showForm && items && items.length === 0 ? (
        <div className="kalenda-panel-muted kalenda-stack-sm">
          <p className="kalenda-title">Noch keine Event-Typen</p>
          <p className="kalenda-body">Lege den ersten an — dann kannst du den Buchungslink teilen.</p>
          <button type="button" className="kalenda-btn kalenda-btn-primary" onClick={startCreate}>
            Ersten Typ anlegen
          </button>
        </div>
      ) : null}

      {!showForm && filtered && items && items.length > 0 && filtered.length === 0 ? (
        <div className="kalenda-stack-sm">
          <p className="kalenda-body">Keine Treffer für diesen Filter.</p>
          <button
            type="button"
            className="kalenda-btn kalenda-btn-secondary"
            onClick={() => {
              setQuery("");
              setStatusFilter("all");
            }}
          >
            Filter zurücksetzen
          </button>
        </div>
      ) : null}

      {!showForm && filtered && filtered.length > 0 ? (
        <div className="kalenda-et-grid">
          {filtered.map((et) => {
            const meta = getEventTypeMeta(et.slug);
            return (
              <article key={et.id} className="kalenda-et-card">
                <span
                  className={
                    et.active ? "kalenda-status kalenda-status-ok" : "kalenda-status"
                  }
                >
                  {et.active ? "aktiv" : "inaktiv"}
                </span>
                <h2 className="kalenda-title">{et.title}</h2>
                <p className="kalenda-muted">
                  {formatDuration(et.duration_minutes)}
                  {" · "}
                  {formatPrice(et.price_cents) ?? "kostenlos"}
                  {et.intake_fields.length
                    ? ` · ${et.intake_fields.length} Intake`
                    : ""}
                  {" · "}
                  {LOCATION_LABELS[meta.location_type]}
                </p>
                {et.description ? <p className="kalenda-body">{et.description}</p> : null}
                <div className="kalenda-row">
                  <Link
                    to="/b/$slug"
                    params={{ slug: et.slug }}
                    className="kalenda-btn kalenda-btn-primary"
                  >
                    Öffnen
                  </Link>
                  <button
                    type="button"
                    className="kalenda-btn kalenda-btn-ghost"
                    onClick={() => void copyLink(et.slug)}
                  >
                    Link kopieren
                  </button>
                  <button
                    type="button"
                    className="kalenda-btn kalenda-btn-ghost"
                    onClick={() => startEdit(et)}
                  >
                    Bearbeiten
                  </button>
                  <button
                    type="button"
                    className="kalenda-btn kalenda-btn-secondary"
                    onClick={() => startAvailability(et)}
                  >
                    Verfügbarkeit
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
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
