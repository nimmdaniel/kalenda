import { Link, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { loadBranding } from "../admin/branding";
import { loadEmbedConfig } from "../app/embed/settings";
import { buildEmbedSrc, generateSnippet } from "../app/embed/snippet";
import { fixtureEventTypes } from "../booking/fixtures";

export const Route = createFileRoute("/embed-demo")({
  component: EmbedDemoPage,
});

/**
 * Public sandbox to paste/try embed snippets without leaving Kalenda.
 * Uses saved embed settings when present, else fixture slug + defaults.
 */
function EmbedDemoPage() {
  const branding = useMemo(() => loadBranding(), []);
  const saved = useMemo(() => loadEmbedConfig(), []);
  const slug = saved.slug || fixtureEventTypes()[0]?.slug || "erstgespraech";
  const config = { ...saved, slug };
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const primary = config.buttonColor || branding.primary;
  const ctx = { origin, primaryColor: primary, brandName: branding.name };
  const src = buildEmbedSrc(config, ctx);

  const [kind, setKind] = useState(config.kind);
  const [open, setOpen] = useState(false);

  return (
    <main className="kalenda kalenda-page" style={{ maxWidth: "48rem" }}>
      <header className="kalenda-stack-sm">
        <p className="kalenda-muted">
          <Link to="/app/embed">← Embed-Generator</Link>
        </p>
        <h1 className="kalenda-display">Embed-Testseite</h1>
        <p className="kalenda-body">
          Simuliert eine Fremdseite. Slug: <span className="kalenda-token">{slug}</span>
        </p>
      </header>

      <div className="kalenda-segment" role="tablist" aria-label="Demo-Typ">
        {(["inline", "popup", "floating"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            className="kalenda-segment-btn"
            aria-selected={kind === k}
            onClick={() => {
              setKind(k);
              setOpen(false);
            }}
          >
            {k}
          </button>
        ))}
      </div>

      {kind === "inline" ? (
        <div className="kalenda-stack">
          <p className="kalenda-muted">Inline-iframe (Loading vom Browser):</p>
          <iframe
            src={src}
            title="Kalenda Embed Demo"
            style={{
              width: "100%",
              height: config.height,
              border: "1px solid var(--color-border)",
              borderRadius: config.borderRadius,
              display: "block",
              background: "var(--color-surface-muted)",
            }}
          />
        </div>
      ) : (
        <div className="kalenda-embed-widget-stage" style={{ minHeight: "16rem" }}>
          <p className="kalenda-body">Beispiel-Landing: „Buche dein Erstgespräch.“</p>
          <button
            type="button"
            className="kalenda-btn"
            style={{
              background: primary,
              color: "#fff",
              border: 0,
              borderRadius: kind === "floating" ? "999px" : config.borderRadius,
              position: kind === "floating" ? "absolute" : undefined,
              right: kind === "floating" ? "1rem" : undefined,
              bottom: kind === "floating" ? "1rem" : undefined,
            }}
            onClick={() => setOpen(true)}
          >
            {config.buttonText}
          </button>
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
                style={{ borderRadius: config.borderRadius, height: `min(90vh, ${config.height})` }}
              >
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary kalenda-embed-modal-close"
                  aria-label="Schließen"
                  onClick={() => setOpen(false)}
                >
                  ×
                </button>
                <iframe src={src} title="Kalenda Embed Demo" style={{ width: "100%", height: "100%", border: 0 }} />
              </div>
            </div>
          ) : null}
        </div>
      )}

      <details className="kalenda-panel kalenda-stack-sm">
        <summary className="kalenda-label">Generiertes Snippet (aktueller Typ in Settings)</summary>
        <pre className="kalenda-embed-snippet">{generateSnippet(config, ctx)}</pre>
      </details>
    </main>
  );
}
