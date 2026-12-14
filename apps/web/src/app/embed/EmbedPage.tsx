import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { getStoredToken, listAdminEventTypes } from "../../admin/api";
import { loadBranding } from "../../admin/branding";
import type { AdminEventType } from "../../admin/types";
import { fixtureEventTypes } from "../../booking/fixtures";
import { loadEmbedConfig, saveEmbedConfig } from "./settings";
import { buildEmbedSrc, generateSnippet } from "./snippet";
import { DEFAULT_EMBED, type EmbedConfig, type EmbedKind, type EmbedTheme } from "./types";

const KINDS: { id: EmbedKind; label: string; hint: string }[] = [
  { id: "inline", label: "Inline", hint: "Iframe im Content" },
  { id: "popup", label: "Popup", hint: "Button öffnet Modal" },
  { id: "floating", label: "Floating", hint: "Button unten rechts" },
];

export function EmbedPage() {
  const branding = useMemo(() => loadBranding(), []);
  const [config, setConfig] = useState<EmbedConfig>(() => loadEmbedConfig());
  const [eventTypes, setEventTypes] = useState<AdminEventType[] | null>(null);
  const [fixtureSlugs, setFixtureSlugs] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    const token = getStoredToken();
    function seedSlug(slugs: string[]) {
      setConfig((c) => (c.slug || !slugs[0] ? c : { ...c, slug: slugs[0]! }));
    }
    if (!token || token === "fixture-demo") {
      const fixtures = fixtureEventTypes();
      const slugs = fixtures.map((e) => e.slug);
      setFixtureSlugs(slugs);
      setEventTypes([]);
      seedSlug(slugs);
      return;
    }
    listAdminEventTypes(token)
      .then((list) => {
        setEventTypes(list);
        setFixtureSlugs([]);
        seedSlug(list.map((e) => e.slug));
      })
      .catch(() => {
        const fixtures = fixtureEventTypes();
        const slugs = fixtures.map((e) => e.slug);
        setFixtureSlugs(slugs);
        setEventTypes([]);
        seedSlug(slugs);
      });
  }, []);

  const primaryColor = config.buttonColor || branding.primary;
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const ctx = useMemo(
    () => ({ origin, primaryColor, brandName: branding.name }),
    [origin, primaryColor, branding.name],
  );

  const snippet = useMemo(
    () => generateSnippet({ ...config, slug: config.slug || "SLUG" }, ctx),
    [config, ctx],
  );

  const previewSrc = useMemo(() => {
    if (!config.slug) return null;
    return buildEmbedSrc(config, ctx);
  }, [config, ctx]);

  const slugOptions = useMemo(() => {
    if (eventTypes && eventTypes.length > 0) {
      return eventTypes.map((e) => ({
        slug: e.slug,
        title: e.title,
        active: e.active,
      }));
    }
    return fixtureSlugs.map((slug) => ({
      slug,
      title: fixtureEventTypes().find((e) => e.slug === slug)?.title ?? slug,
      active: true,
    }));
  }, [eventTypes, fixtureSlugs]);

  const selectedMeta = slugOptions.find((s) => s.slug === config.slug);

  function patch(p: Partial<EmbedConfig>) {
    setConfig((c) => ({ ...c, ...p }));
    setCopied(false);
    setStatus(null);
  }

  function onSave() {
    saveEmbedConfig(config);
    setStatus("Embed-Einstellungen lokal gespeichert (localStorage).");
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setStatus("Snippet in die Zwischenablage kopiert.");
    } catch {
      setStatus("Kopieren fehlgeschlagen — Text manuell markieren.");
    }
  }

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-headline">Embed</h1>
        <p className="kalenda-muted">
          Booking auf der eigenen Domain einbinden — Inline, Popup oder Floating-Button. Traffic
          bleibt bei dir.
        </p>
      </header>

      {status ? <p className="kalenda-muted">{status}</p> : null}

      <div className="kalenda-embed-layout">
        <div className="kalenda-stack kalenda-embed-form">
          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Typ</legend>
            <div className="kalenda-segment" role="tablist" aria-label="Embed-Typ">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  role="tab"
                  className="kalenda-segment-btn"
                  aria-selected={config.kind === k.id}
                  onClick={() => patch({ kind: k.id })}
                >
                  {k.label}
                </button>
              ))}
            </div>
            <p className="kalenda-muted">
              {KINDS.find((k) => k.id === config.kind)?.hint}
            </p>
          </fieldset>

          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Event Type</legend>
            {eventTypes === null ? (
              <p className="kalenda-muted">Lade Event-Typen …</p>
            ) : slugOptions.length === 0 ? (
              <div className="kalenda-stack-sm">
                <p className="kalenda-body">Keine Event-Typen für das Embed.</p>
                <Link to="/app/event-types" className="kalenda-btn kalenda-btn-secondary">
                  Event-Typ anlegen
                </Link>
              </div>
            ) : (
              <div className="kalenda-field">
                <label className="kalenda-label" htmlFor="emb-slug">
                  Slug
                </label>
                <select
                  id="emb-slug"
                  className="kalenda-select"
                  value={config.slug}
                  onChange={(e) => patch({ slug: e.target.value })}
                >
                  <option value="">Bitte wählen</option>
                  {slugOptions.map((o) => (
                    <option key={o.slug} value={o.slug}>
                      {o.title} ({o.slug}){o.active ? "" : " — inaktiv"}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {selectedMeta && !selectedMeta.active ? (
              <div className="kalenda-stack-sm" role="alert">
                <p className="kalenda-error">
                  Event Type ist inaktiv — Embed zeigt ggf. keine Slots.
                </p>
                <Link to="/app/event-types" className="kalenda-btn kalenda-btn-secondary">
                  Event-Typ aktivieren
                </Link>
              </div>
            ) : null}
          </fieldset>

          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Parameter</legend>
            <div className="kalenda-row kalenda-align-end">
              <div className="kalenda-field kalenda-field-grow">
                <label className="kalenda-label" htmlFor="emb-w">
                  Breite
                </label>
                <input
                  id="emb-w"
                  className="kalenda-input"
                  value={config.width}
                  onChange={(e) => patch({ width: e.target.value })}
                />
              </div>
              <div className="kalenda-field kalenda-field-grow">
                <label className="kalenda-label" htmlFor="emb-h">
                  Höhe
                </label>
                <input
                  id="emb-h"
                  className="kalenda-input"
                  value={config.height}
                  onChange={(e) => patch({ height: e.target.value })}
                />
              </div>
              <div className="kalenda-field kalenda-field-grow">
                <label className="kalenda-label" htmlFor="emb-theme">
                  Theme
                </label>
                <select
                  id="emb-theme"
                  className="kalenda-select"
                  value={config.theme}
                  onChange={(e) => patch({ theme: e.target.value as EmbedTheme })}
                >
                  <option value="auto">auto</option>
                  <option value="light">light</option>
                  <option value="dark">dark</option>
                </select>
              </div>
            </div>
            <label className="kalenda-row kalenda-consent">
              <input
                type="checkbox"
                checked={config.hideHeader}
                onChange={(e) => patch({ hideHeader: e.target.checked })}
              />
              <span className="kalenda-body">Header kompakt (Hide-Header)</span>
            </label>
            {config.kind !== "inline" ? (
              <>
                <div className="kalenda-field">
                  <label className="kalenda-label" htmlFor="emb-btn">
                    Button-Text
                  </label>
                  <input
                    id="emb-btn"
                    className="kalenda-input"
                    value={config.buttonText}
                    onChange={(e) => patch({ buttonText: e.target.value })}
                  />
                </div>
                <div className="kalenda-field">
                  <label className="kalenda-label" htmlFor="emb-btn-color">
                    Button-Farbe (Override, leer = Branding-Primär)
                  </label>
                  <div className="kalenda-row">
                    <input
                      id="emb-btn-color"
                      type="color"
                      className="kalenda-input"
                      value={primaryColor}
                      onChange={(e) => patch({ buttonColor: e.target.value })}
                    />
                    <button
                      type="button"
                      className="kalenda-btn kalenda-btn-secondary"
                      onClick={() => patch({ buttonColor: "" })}
                    >
                      Aus Branding
                    </button>
                  </div>
                </div>
              </>
            ) : null}
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="emb-radius">
                Border-Radius
              </label>
              <input
                id="emb-radius"
                className="kalenda-input"
                value={config.borderRadius}
                onChange={(e) => patch({ borderRadius: e.target.value })}
              />
            </div>
          </fieldset>

          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Snippet</legend>
            <pre className="kalenda-embed-snippet" tabIndex={0}>
              {snippet}
            </pre>
            <div className="kalenda-row">
              <button type="button" className="kalenda-btn kalenda-btn-primary" onClick={() => void onCopy()}>
                Code kopieren
              </button>
              <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={onSave}>
                Einstellungen speichern
              </button>
              <button
                type="button"
                className="kalenda-btn kalenda-btn-secondary"
                onClick={() => {
                  setConfig({ ...DEFAULT_EMBED, slug: config.slug });
                  setStatus("Entwurf zurückgesetzt.");
                }}
              >
                Defaults
              </button>
            </div>
          </fieldset>

          <div className="kalenda-panel-muted kalenda-stack-sm">
            <h2 className="kalenda-title">Branding im Embed</h2>
            <ul className="kalenda-body kalenda-note-list">
              <li>Primärfarbe → Buttons im iframe + Default-Buttonfarbe</li>
              <li>Logo, Name, Confirmation-Texte → Booking-Page im iframe</li>
              <li>Custom CSS/HTML → gilt im Embed-Dokument (nicht auf der Host-Seite)</li>
              <li>„Powered by“ → bei Hide-Header im Embed aus</li>
              <li>Overrides hier: Button-Farbe, Border-Radius, Theme, Maße</li>
            </ul>
          </div>

          <div className="kalenda-panel-muted kalenda-stack-sm">
            <h2 className="kalenda-title">Einbindung</h2>
            <p className="kalenda-body">
              <strong>Eigenes HTML:</strong> Snippet vor <span className="kalenda-token">&lt;/body&gt;</span>{" "}
              einfügen.
            </p>
            <p className="kalenda-body">
              <strong>WordPress:</strong> Custom-HTML-Block oder Theme-Footer; ggf. iframe-Plugin.
            </p>
            <p className="kalenda-body">
              <strong>Webflow:</strong> Embed-Element, Snippet einfügen, Publish.
            </p>
            <p className="kalenda-muted">
              Testseite:{" "}
              <Link to="/embed-demo">/embed-demo</Link>
            </p>
          </div>
        </div>

        <aside className="kalenda-embed-preview-pane kalenda-stack">
          <h2 className="kalenda-headline">Live-Preview</h2>
          {!config.slug ? (
            <p className="kalenda-body">Wähle einen Event Type für die Vorschau.</p>
          ) : config.kind === "inline" ? (
            <div
              className="kalenda-embed-preview-frame"
              style={{ width: config.width, maxWidth: "100%", borderRadius: config.borderRadius }}
            >
              <iframe
                key={previewSrc ?? "x"}
                src={previewSrc ?? undefined}
                title="Embed-Vorschau"
                style={{
                  width: "100%",
                  height: config.height,
                  border: 0,
                  borderRadius: config.borderRadius,
                  display: "block",
                  background: "var(--color-surface-muted)",
                }}
              />
            </div>
          ) : (
            <EmbedWidgetPreview
              kind={config.kind}
              src={previewSrc!}
              buttonText={config.buttonText}
              buttonColor={primaryColor}
              borderRadius={config.borderRadius}
              height={config.height}
            />
          )}
        </aside>
      </div>
    </section>
  );
}

function EmbedWidgetPreview({
  kind,
  src,
  buttonText,
  buttonColor,
  borderRadius,
  height,
}: {
  kind: "popup" | "floating";
  src: string;
  buttonText: string;
  buttonColor: string;
  borderRadius: string;
  height: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="kalenda-embed-widget-demo">
      <p className="kalenda-muted">
        {kind === "floating"
          ? "Floating-Button erscheint unten rechts in dieser Vorschau-Box."
          : "Klick öffnet das Modal (wie auf der Zielseite)."}
      </p>
      <div className="kalenda-embed-widget-stage">
        {kind === "popup" ? (
          <button
            type="button"
            className="kalenda-btn"
            style={{
              background: buttonColor,
              color: "#fff",
              borderRadius,
              border: 0,
            }}
            onClick={() => setOpen(true)}
          >
            {buttonText}
          </button>
        ) : (
          <button
            type="button"
            style={{
              position: "absolute",
              right: "1rem",
              bottom: "1rem",
              appearance: "none",
              cursor: "pointer",
              border: 0,
              background: buttonColor,
              color: "#fff",
              padding: "0.875rem 1.25rem",
              borderRadius: "999px",
              font: "inherit",
              fontWeight: 600,
              boxShadow: "0 4px 14px rgb(0 0 0 / 18%)",
            }}
            onClick={() => setOpen(true)}
          >
            {buttonText}
          </button>
        )}
        {open ? (
          <div
            className="kalenda-embed-modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div
              className="kalenda-embed-modal-panel"
              style={{ borderRadius, height: `min(90vh, ${height})` }}
            >
              <button
                type="button"
                className="kalenda-btn kalenda-btn-secondary kalenda-embed-modal-close"
                aria-label="Schließen"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
              <iframe src={src} title="Embed-Vorschau" style={{ width: "100%", height: "100%", border: 0 }} />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
