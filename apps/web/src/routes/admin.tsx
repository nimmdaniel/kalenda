import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AnalyticsPanel } from "../admin/AnalyticsPanel";
import { BookingsPanel } from "../admin/BookingsPanel";
import { EventTypesPanel } from "../admin/EventTypesPanel";
import { LoginForm } from "../admin/LoginForm";
import { OnboardingWizard } from "../admin/OnboardingWizard";
import { TrainersPanel } from "../admin/TrainersPanel";
import { clearToken, getStoredToken, storeToken } from "../admin/api";
import {
  applyBranding,
  isOnboardingDone,
  loadBranding,
  mergeBranding,
  resetOnboardingDone,
  saveBranding,
  type Branding,
} from "../admin/branding";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

type Tab = "eventtypes" | "bookings" | "analytics" | "trainers" | "brand";

function AdminPage() {
  const [token, setToken] = useState<string | null>(getStoredToken);
  const [tab, setTab] = useState<Tab>("eventtypes");
  const [branding, setBranding] = useState<Branding>(() => loadBranding());
  const [showWizard, setShowWizard] = useState(() => !isOnboardingDone());
  const [brandName, setBrandName] = useState(branding.name);
  const [brandPrimary, setBrandPrimary] = useState(branding.primary);

  useEffect(() => {
    applyBranding(branding);
  }, [branding]);

  if (!token) {
    return (
      <main className="kalenda kalenda-page" style={{ maxWidth: "24rem", justifyContent: "center" }}>
        <header className="kalenda-stack-sm">
          <h1 className="kalenda-display">{branding.name} Admin</h1>
          <p className="kalenda-muted">Token aus der Server-Umgebung (ADMIN_TOKEN).</p>
        </header>
        <LoginForm
          onLogin={(t) => {
            storeToken(t);
            setToken(t);
            setShowWizard(!isOnboardingDone());
          }}
        />
      </main>
    );
  }

  function logout() {
    clearToken();
    setToken(null);
  }

  if (showWizard) {
    return (
      <main className="kalenda kalenda-page" style={{ maxWidth: "36rem" }}>
        <header className="kalenda-row" style={{ justifyContent: "space-between" }}>
          <h1 className="kalenda-display">{branding.name}</h1>
          <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={logout}>
            Abmelden
          </button>
        </header>
        <OnboardingWizard
          token={token}
          branding={branding}
          onBrandingChange={setBranding}
          onUnauthorized={logout}
          onFinished={() => setShowWizard(false)}
        />
      </main>
    );
  }

  return (
    <main className="kalenda kalenda-page" style={{ maxWidth: "48rem" }}>
      <header className="kalenda-row" style={{ justifyContent: "space-between" }}>
        <div className="kalenda-stack-sm">
          <h1 className="kalenda-display">{branding.name} Admin</h1>
          <p className="kalenda-muted">Self-hosted Scheduling · Quiet Desk</p>
        </div>
        <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={logout}>
          Abmelden
        </button>
      </header>

      <nav className="kalenda-row" aria-label="Admin-Bereiche">
        {(
          [
            ["eventtypes", "Event-Typen"],
            ["bookings", "Buchungen"],
            ["analytics", "Analytics"],
            ["trainers", "Trainer"],
            ["brand", "Marke"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={
              tab === key ? "kalenda-btn kalenda-btn-primary" : "kalenda-btn kalenda-btn-secondary"
            }
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "eventtypes" ? (
        <EventTypesPanel token={token} onUnauthorized={logout} />
      ) : tab === "bookings" ? (
        <BookingsPanel token={token} onUnauthorized={logout} />
      ) : tab === "analytics" ? (
        <AnalyticsPanel token={token} onUnauthorized={logout} />
      ) : tab === "trainers" ? (
        <TrainersPanel token={token} onUnauthorized={logout} />
      ) : (
        <section className="kalenda-stack">
          <header className="kalenda-stack-sm">
            <h2 className="kalenda-headline">Marke / Whitelabel</h2>
            <p className="kalenda-muted">
              Kurzform hier — vollständige Whitelabel-UI unter{" "}
              <a href="/app/settings/branding">/app/settings/branding</a>. Persistenz:
              localStorage.
            </p>
          </header>
          <form
            className="kalenda-panel kalenda-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const next = mergeBranding(branding, {
                name: brandName.trim() || "kalenda",
                primary: /^#[0-9a-fA-F]{6}$/.test(brandPrimary)
                  ? brandPrimary
                  : branding.primary,
              });
              saveBranding(next);
              applyBranding(next);
              setBranding(next);
            }}
          >
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="brand-name">
                Anzeigename
              </label>
              <input
                id="brand-name"
                className="kalenda-input"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
              />
            </div>
            <div className="kalenda-field">
              <label className="kalenda-label" htmlFor="brand-primary">
                Akzentfarbe
              </label>
              <input
                id="brand-primary"
                type="color"
                className="kalenda-input"
                value={brandPrimary}
                onChange={(e) => setBrandPrimary(e.target.value)}
              />
            </div>
            <div className="kalenda-row">
              <button type="submit" className="kalenda-btn kalenda-btn-primary">
                Speichern
              </button>
              <button
                type="button"
                className="kalenda-btn kalenda-btn-secondary"
                onClick={() => {
                  resetOnboardingDone();
                  setShowWizard(true);
                }}
              >
                Onboarding erneut
              </button>
            </div>
          </form>
          <div className="kalenda-panel-muted kalenda-stack-sm">
            <h3 className="kalenda-title">Nächste Schritte</h3>
            <ul className="kalenda-body" style={{ margin: 0, paddingInlineStart: "1.25rem" }}>
              <li>Domain / Tailscale / Reverse-Proxy konfigurieren</li>
              <li>SMTP / gog für Mails (#62)</li>
              <li>Stripe verbinden (#27 / #63)</li>
              <li>Video-Links am Event-Typ (#24 / #25)</li>
            </ul>
          </div>
        </section>
      )}
    </main>
  );
}
