import {
  brandingPreviewStyle,
  formatConfirmDescription,
  type Branding,
} from "../../admin/branding";
import { PoweredBy } from "./PoweredBy";

type Props = {
  branding: Branding;
  mode: "booking" | "confirm";
};

export function BookingPreview({ branding, mode }: Props) {
  return (
    <div
      className="kalenda kalenda-brand-preview"
      style={brandingPreviewStyle(branding)}
      aria-label="Live-Vorschau Buchungsseite"
    >
      {branding.headerHtml.trim() ? (
        <div
          className="kalenda-brand-html"
          dangerouslySetInnerHTML={{ __html: branding.headerHtml }}
        />
      ) : null}

      {mode === "booking" ? (
        <div className="kalenda-booking kalenda-brand-preview-card">
          <aside className="kalenda-booking-host" style={{ borderRight: "none" }}>
            <div className="kalenda-booking-host-top">
              {branding.logoDataUrl ? (
                <img
                  src={branding.logoDataUrl}
                  alt=""
                  className="kalenda-brand-logo"
                />
              ) : (
                <span
                  className="kalenda-swatch kalenda-booking-swatch"
                  style={{ background: "var(--color-brand-accent, var(--color-accent))" }}
                  aria-hidden="true"
                />
              )}
              <p className="kalenda-muted">{branding.name}</p>
            </div>
            <h2 className="kalenda-display" style={{ fontSize: "1.25rem" }}>
              Erstgespräch
            </h2>
            <ul className="kalenda-booking-facts">
              <li>30 Min</li>
              <li>kostenlos</li>
              <li>Video</li>
            </ul>
            <p className="kalenda-muted">Vorschau — nicht buchbar.</p>
          </aside>
          <div className="kalenda-booking-main">
            <p className="kalenda-headline">Tag wählen</p>
            <div className="kalenda-row">
              <button type="button" className="kalenda-day" aria-pressed="true" tabIndex={-1}>
                <span className="kalenda-day-label">Mo</span>
                <span className="kalenda-day-sub">15. Dez</span>
              </button>
              <button type="button" className="kalenda-day" tabIndex={-1}>
                <span className="kalenda-day-label">Di</span>
                <span className="kalenda-day-sub">16. Dez</span>
              </button>
            </div>
            <div className="kalenda-row" style={{ marginTop: "0.75rem" }}>
              <button type="button" className="kalenda-slot" aria-pressed="true" tabIndex={-1}>
                10:00
              </button>
              <button type="button" className="kalenda-slot" tabIndex={-1}>
                11:00
              </button>
            </div>
            <button
              type="button"
              className="kalenda-btn kalenda-btn-primary"
              style={{ marginTop: "1rem" }}
              tabIndex={-1}
            >
              Termin fixieren
            </button>
          </div>
        </div>
      ) : (
        <div className="kalenda-panel kalenda-success kalenda-stack kalenda-brand-preview-card">
          {branding.logoDataUrl ? (
            <img src={branding.logoDataUrl} alt="" className="kalenda-brand-logo" />
          ) : null}
          <p className="kalenda-muted">{branding.name}</p>
          <h2 className="kalenda-title">{branding.confirmTitle}</h2>
          <p className="kalenda-body">
            {formatConfirmDescription(branding.confirmDescription, {
              name: "Maria Huber",
              email: "maria@example.com",
            })}
          </p>
          <button type="button" className="kalenda-btn kalenda-btn-secondary" tabIndex={-1}>
            {branding.confirmCta}
          </button>
        </div>
      )}

      {branding.footerHtml.trim() ? (
        <div
          className="kalenda-brand-html"
          dangerouslySetInnerHTML={{ __html: branding.footerHtml }}
        />
      ) : null}
      <PoweredBy show={branding.showPoweredBy} />
    </div>
  );
}
