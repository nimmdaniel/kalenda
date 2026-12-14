import { useEffect, useState } from "react";

import { getStoredToken } from "../../admin/api";
import {
  FONT_OPTIONS,
  applyBranding,
  defaultBranding,
  isHex,
  loadBranding,
  mergeBranding,
  type Branding,
  type FontChoice,
} from "../../admin/branding";
import { applyAccentColor } from "../../branding/accent-tokens";
import { fetchAdminBranding, saveAdminBranding, uploadAdminLogo } from "../../branding/api";
import type { HostBrandingPublic } from "../../branding/types";
import { BookingPreview } from "./BookingPreview";

const LOGO_MAX_BYTES = 2_500_000;

type ServerExtras = {
  subtitle: string;
  privacy_url: string;
  imprint_url: string;
  footer_text: string;
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export function BrandingSettingsPage() {
  const [draft, setDraft] = useState<Branding>(() => defaultBranding());
  const [saved, setSaved] = useState<Branding>(() => defaultBranding());
  const [serverExtras, setServerExtras] = useState<ServerExtras>({
    subtitle: "",
    privacy_url: "",
    imprint_url: "",
    footer_text: "",
  });
  const [savedExtras, setSavedExtras] = useState<ServerExtras>(serverExtras);
  const [previewMode, setPreviewMode] = useState<"booking" | "confirm">("booking");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    void fetchAdminBranding(token)
      .then((h) => {
        const legacy = loadBranding();
        let footer = h.footer_text;
        if (!footer && legacy.footerHtml.trim()) {
          footer = stripHtml(legacy.footerHtml);
        }
        const extras = {
          subtitle: h.subtitle,
          privacy_url: h.privacy_url,
          imprint_url: h.imprint_url,
          footer_text: footer,
        };
        setServerExtras(extras);
        setSavedExtras(extras);
        const next = mergeBranding(defaultBranding(), {
          name: h.display_name || legacy.name,
          primary: h.accent_color || legacy.primary,
          logoDataUrl: h.logo_url || legacy.logoDataUrl,
        });
        setDraft(next);
        setSaved(next);
        applyAccentColor(next.primary);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => setLoading(false));
  }, []);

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
    const token = getStoredToken();
    if (!token) {
      setError("Admin-API-Token fehlt — unter Event-Typen hinterlegen.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const body: HostBrandingPublic = {
        display_name: draft.name.trim(),
        subtitle: serverExtras.subtitle.trim(),
        logo_url: draft.logoDataUrl?.startsWith("http") ? draft.logoDataUrl : "",
        accent_color: draft.primary,
        privacy_url: serverExtras.privacy_url.trim(),
        imprint_url: serverExtras.imprint_url.trim(),
        footer_text: serverExtras.footer_text.trim(),
      };
      const stored = await saveAdminBranding(token, body);
      const next = mergeBranding(draft, {
        name: stored.display_name,
        primary: stored.accent_color,
        logoDataUrl: stored.logo_url || null,
      });
      const extras = {
        subtitle: stored.subtitle,
        privacy_url: stored.privacy_url,
        imprint_url: stored.imprint_url,
        footer_text: stored.footer_text,
      };
      setDraft(next);
      setSaved(next);
      setServerExtras(extras);
      setSavedExtras(extras);
      applyAccentColor(next.primary);
      setStatus("Gespeichert — Gäste sehen das nach dem nächsten Seitenaufruf.");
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
    setServerExtras(savedExtras);
    applyAccentColor(saved.primary);
    setStatus("Entwurf verworfen.");
  }

  async function onLogo(file: File | null) {
    if (!file) {
      patch({ logoDataUrl: null });
      return;
    }
    if (file.type === "image/svg+xml" || file.name.endsWith(".svg")) {
      setError("SVG ist nicht erlaubt — bitte PNG, JPEG oder WebP.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Logo muss ein Bild sein (PNG/JPEG/WebP).");
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      setError(`Logo zu groß (max. ${Math.round(LOGO_MAX_BYTES / 1_000_000)} MB).`);
      return;
    }
    const token = getStoredToken();
    if (!token) {
      setError("Logo-Upload braucht den Admin-API-Token.");
      return;
    }
    setError(null);
    try {
      const stored = await uploadAdminLogo(token, file);
      patch({ logoDataUrl: stored.logo_url || null });
      setStatus("Logo hochgeladen.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const dirty =
    JSON.stringify(draft) !== JSON.stringify(saved) ||
    JSON.stringify(serverExtras) !== JSON.stringify(savedExtras);

  return (
    <div className="kalenda-brand-settings">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-title">Marke / Whitelabel</h2>
        <p className="kalenda-muted">
          Branding kommt von der API — Gäste sehen dasselbe auf /b und im Embed.
        </p>
      </header>

      {loading ? <p className="kalenda-muted">Lade Branding …</p> : null}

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
              <label className="kalenda-label" htmlFor="br-subtitle">
                Untertitel
              </label>
              <input
                id="br-subtitle"
                className="kalenda-input"
                value={serverExtras.subtitle}
                onChange={(e) =>
                  setServerExtras((s) => ({ ...s, subtitle: e.target.value }))
                }
              />
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-logo">
                Logo
              </label>
              <input
                id="br-logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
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
                <p className="kalenda-muted">Ohne Logo zeigen Gäste deine Initialen.</p>
              )}
            </div>
          </fieldset>

          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Recht & Vertrauen</legend>
            {!serverExtras.privacy_url || !serverExtras.imprint_url ? (
              <p className="kalenda-error" role="status">
                Datenschutz- und Impressum-URL fehlen noch — Gäste sehen die Links erst, wenn du
                sie setzt.
              </p>
            ) : null}
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-privacy">
                Datenschutz-URL
              </label>
              <input
                id="br-privacy"
                className="kalenda-input"
                type="url"
                value={serverExtras.privacy_url}
                onChange={(e) =>
                  setServerExtras((s) => ({ ...s, privacy_url: e.target.value }))
                }
                placeholder="https://…"
              />
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-imprint">
                Impressum-URL
              </label>
              <input
                id="br-imprint"
                className="kalenda-input"
                type="url"
                value={serverExtras.imprint_url}
                onChange={(e) =>
                  setServerExtras((s) => ({ ...s, imprint_url: e.target.value }))
                }
                placeholder="https://…"
              />
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="br-footer-text">
                Fußzeile (Plaintext)
              </label>
              <textarea
                id="br-footer-text"
                className="kalenda-textarea"
                rows={2}
                value={serverExtras.footer_text}
                onChange={(e) =>
                  setServerExtras((s) => ({ ...s, footer_text: e.target.value }))
                }
              />
            </div>
          </fieldset>

          <fieldset className="kalenda-panel kalenda-stack">
            <legend className="kalenda-headline">Farben & Schrift</legend>
            {applyAccentColor(draft.primary).contrastWarning ? (
              <p className="kalenda-error" role="status">
                Akzentfarbe hat knappen Kontrast — Textfarbe wird automatisch angepasst.
              </p>
            ) : null}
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
