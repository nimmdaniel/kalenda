import { useEffect, useState } from "react";

import {
  FONT_OPTIONS,
  applyBranding,
  defaultBranding,
  isHex,
  loadBranding,
  mergeBranding,
  persistBrandingMock,
  type Branding,
  type FontChoice,
} from "../../admin/branding";
import { BookingPreview } from "./BookingPreview";

const LOGO_MAX_BYTES = 200_000;

export function BrandingSettingsPage() {
  const [draft, setDraft] = useState<Branding>(() => loadBranding());
  const [saved, setSaved] = useState<Branding>(() => loadBranding());
  const [previewMode, setPreviewMode] = useState<"booking" | "confirm">("booking");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    applyBranding(draft);
  }, [draft]);

  useEffect(() => {
    return () => {
      applyBranding(loadBranding());
    };
  }, []);

  function patch(p: Partial<Branding>) {
    setDraft((cur) => mergeBranding(cur, p));
    setStatus(null);
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const next = mergeBranding(draft, {});
      const result = await persistBrandingMock(next);
      applyBranding(next);
      setDraft(next);
      setSaved(next);
      setStatus(`Gespeichert (${result.storage}) — gilt sofort auf der Booking-Page.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  function onReset() {
    const fresh = defaultBranding();
    setDraft(fresh);
    setStatus("Entwurf auf Defaults zurückgesetzt — noch nicht gespeichert.");
  }

  function onRevert() {
    setDraft(saved);
    applyBranding(saved);
    setStatus("Entwurf verworfen.");
  }

  function onLogo(file: File | null) {
    if (!file) {
      patch({ logoDataUrl: null });
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Logo muss ein Bild sein (PNG/SVG/JPEG/WebP).");
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      setError(`Logo zu groß (max. ${Math.round(LOGO_MAX_BYTES / 1000)} KB im Stub).`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!dataUrl?.startsWith("data:image/")) {
        setError("Logo konnte nicht gelesen werden.");
        return;
      }
      setError(null);
      patch({ logoDataUrl: dataUrl });
    };
    reader.onerror = () => setError("Logo-Upload fehlgeschlagen.");
    reader.readAsDataURL(file);
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  return (
    <div className="kalenda-brand-settings">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-title">Marke / Whitelabel</h2>
        <p className="kalenda-muted">
          Self-hosted: kein erzwungenes Vendor-Branding. Persistenz vorerst localStorage
          (API-Stub).
        </p>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}
      {status ? <p className="kalenda-muted">{status}</p> : null}

      <div className="kalenda-brand-layout">
        <form className="kalenda-stack kalenda-brand-form" onSubmit={onSave}>
          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Identität</legend>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-name">
                Anzeigename
              </label>
              <input
                id="br-name"
                className="kalenda-input"
                value={draft.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-logo">
                Logo (Upload-Stub, data-URL)
              </label>
              <input
                id="br-logo"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="kalenda-input"
                onChange={(e) => onLogo(e.target.files?.[0] ?? null)}
              />
              {draft.logoDataUrl ? (
                <div className="kalenda-row">
                  <img src={draft.logoDataUrl} alt="Logo-Vorschau" className="kalenda-brand-logo" />
                  <button
                    type="button"
                    className="kalenda-btn kalenda-btn-secondary"
                    onClick={() => patch({ logoDataUrl: null })}
                  >
                    Logo entfernen
                  </button>
                </div>
              ) : (
                <p className="kalenda-muted">Kein Remote-Storage — Bild bleibt im Browser.</p>
              )}
            </div>
          </fieldset>

          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Farben & Schrift</legend>
            <div className="kalenda-row" style={{ alignItems: "flex-end" }}>
              <ColorField
                id="br-primary"
                label="Primärfarbe (Buttons)"
                value={draft.primary}
                onChange={(v) => patch({ primary: v })}
              />
              <ColorField
                id="br-accent"
                label="Akzentfarbe"
                value={draft.accent}
                onChange={(v) => patch({ accent: v })}
              />
              <ColorField
                id="br-bg"
                label="Hintergrund"
                value={draft.background}
                onChange={(v) => patch({ background: v })}
              />
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-font">
                Schriftart
              </label>
              <select
                id="br-font"
                className="kalenda-select"
                value={draft.font}
                onChange={(e) => patch({ font: e.target.value as FontChoice })}
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>

          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Bestätigungsseite</legend>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-confirm-title">
                Titel
              </label>
              <input
                id="br-confirm-title"
                className="kalenda-input"
                value={draft.confirmTitle}
                onChange={(e) => patch({ confirmTitle: e.target.value })}
              />
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-confirm-desc">
                Beschreibung
              </label>
              <textarea
                id="br-confirm-desc"
                className="kalenda-textarea"
                value={draft.confirmDescription}
                onChange={(e) => patch({ confirmDescription: e.target.value })}
              />
              <p className="kalenda-muted">Platzhalter: {"{name}"}, {"{email}"}</p>
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-confirm-cta">
                CTA-Label
              </label>
              <input
                id="br-confirm-cta"
                className="kalenda-input"
                value={draft.confirmCta}
                onChange={(e) => patch({ confirmCta: e.target.value })}
              />
            </div>
          </fieldset>

          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Custom CSS / HTML</legend>
            <p className="kalenda-error" role="note">
              Warnung: Custom HTML/CSS kann Layout und Sicherheit beeinflussen. Nur eigenes Markup
              — kein Multi-Tenant-Sanitize.
            </p>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-css">
                Custom CSS
              </label>
              <textarea
                id="br-css"
                className="kalenda-textarea kalenda-token"
                rows={5}
                spellCheck={false}
                value={draft.customCss}
                onChange={(e) => patch({ customCss: e.target.value })}
                placeholder={".kalenda-booking-host { border-color: … }"}
              />
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-header">
                Header HTML
              </label>
              <textarea
                id="br-header"
                className="kalenda-textarea kalenda-token"
                rows={3}
                spellCheck={false}
                value={draft.headerHtml}
                onChange={(e) => patch({ headerHtml: e.target.value })}
                placeholder={'<p class="kalenda-muted">Willkommen</p>'}
              />
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-footer">
                Footer HTML
              </label>
              <textarea
                id="br-footer"
                className="kalenda-textarea kalenda-token"
                rows={3}
                spellCheck={false}
                value={draft.footerHtml}
                onChange={(e) => patch({ footerHtml: e.target.value })}
              />
            </div>
          </fieldset>

          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Vendor-Hinweis</legend>
            <label className="kalenda-row kalenda-consent">
              <input
                type="checkbox"
                checked={draft.showPoweredBy}
                onChange={(e) => patch({ showPoweredBy: e.target.checked })}
              />
              <span className="kalenda-body">
                „Powered by Kalenda“ anzeigen (Standard an, entfernbbar)
              </span>
            </label>
          </fieldset>

          <div className="kalenda-row">
            <button
              type="submit"
              className="kalenda-btn kalenda-btn-primary"
              disabled={saving || !dirty}
            >
              {saving ? "Speichere …" : "Speichern"}
            </button>
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              disabled={!dirty}
              onClick={onRevert}
            >
              Verwerfen
            </button>
            <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={onReset}>
              Defaults
            </button>
          </div>
        </form>

        <aside className="kalenda-brand-preview-pane kalenda-stack">
          <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
            <h3 className="kalenda-headline">Live-Vorschau</h3>
            <div className="kalenda-segment" role="tablist" aria-label="Vorschau-Modus">
              <button
                type="button"
                role="tab"
                className="kalenda-segment-btn"
                aria-selected={previewMode === "booking"}
                onClick={() => setPreviewMode("booking")}
              >
                Booking
              </button>
              <button
                type="button"
                role="tab"
                className="kalenda-segment-btn"
                aria-selected={previewMode === "confirm"}
                onClick={() => setPreviewMode("confirm")}
              >
                Confirmation
              </button>
            </div>
          </div>
          <BookingPreview branding={draft} mode={previewMode} />
          <p className="kalenda-muted">
            Änderungen am Entwurf gelten sofort in dieser Session; Speichern schreibt
            localStorage.
          </p>
        </aside>
      </div>
    </div>
  );
}

function ColorField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="kalenda-field" style={{ minWidth: "8rem" }}>
      <label className="kalenda-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="color"
        className="kalenda-input"
        value={isHex(value) ? value : "#b8956c"}
        onChange={(e) => onChange(e.target.value)}
      />
      <input
        className="kalenda-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} Hex`}
      />
    </div>
  );
}
