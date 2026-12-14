import { useState } from "react";

import {
  adminFetch,
  createAdminEventType,
  listAdminEventTypes,
  listAdminTrainers,
} from "./api";
import {
  applyBranding,
  markOnboardingDone,
  mergeBranding,
  saveBranding,
  type Branding,
} from "./branding";
import { bookingPath, bookingUrl, emptyEventTypeForm } from "./defaults";
import { slugify } from "./slug";
import type { AdminTrainer } from "./types";
import { AdminApiError } from "./types";

type Step = 1 | 2 | 3 | 4;

type Props = {
  token: string;
  branding: Branding;
  onBrandingChange: (b: Branding) => void;
  onUnauthorized: () => void;
  onFinished: () => void;
};

export function OnboardingWizard({
  token,
  branding,
  onBrandingChange,
  onUnauthorized,
  onFinished,
}: Props) {
  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(branding.name);
  const [primary, setPrimary] = useState(branding.primary);
  const [trainerName, setTrainerName] = useState("");
  const [trainerEmail, setTrainerEmail] = useState("");
  const [eventTitle, setEventTitle] = useState("Erstgespräch");
  const [duration, setDuration] = useState(30);
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function finish() {
    markOnboardingDone();
    onFinished();
  }

  function skip() {
    finish();
  }

  function saveBrandStep(e: React.FormEvent) {
    e.preventDefault();
    const next = mergeBranding(branding, {
      name: name.trim() || "kalenda",
      primary: /^#[0-9a-fA-F]{6}$/.test(primary) ? primary : branding.primary,
    });
    saveBranding(next);
    applyBranding(next);
    onBrandingChange(next);
    setStep(2);
  }

  async function saveTrainerStep(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const existing = await listAdminTrainers(token);
      if (existing.length === 0) {
        await adminFetch<AdminTrainer>("/admin/trainers", token, {
          method: "POST",
          body: JSON.stringify({
            name: trainerName.trim(),
            email: trainerEmail.trim(),
            active: true,
            calcurse_data_dir: "",
            gcal_calendar_id: "",
          }),
        });
      }
      setStep(3);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function saveEventStep(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const existing = await listAdminEventTypes(token);
      if (existing.length > 0) {
        setCreatedSlug(existing[0]!.slug);
        setStep(4);
        return;
      }
      const form = emptyEventTypeForm();
      form.title = eventTitle.trim() || "Erstgespräch";
      form.slug = slugify(form.title);
      form.duration_minutes = duration;
      const et = await createAdminEventType(token, form);
      setCreatedSlug(et.slug);
      setStep(4);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!createdSlug) return;
    try {
      await navigator.clipboard.writeText(bookingUrl(createdSlug));
      setCopied(true);
    } catch {
      setError(`Kopieren fehlgeschlagen: ${bookingUrl(createdSlug)}`);
    }
  }

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-headline">Einrichtung</h2>
        <p className="kalenda-muted">
          Schritt {step} von 4 — Branding, Trainer, Event-Typ, Link. Jederzeit überspringbar.
        </p>
        <ol className="kalenda-steps" aria-label="Fortschritt">
          {(
            [
              [1, "Branding"],
              [2, "Trainer"],
              [3, "Event-Typ"],
              [4, "Link"],
            ] as const
          ).map(([n, label]) => (
            <li key={n} data-current={step === n ? "true" : undefined}>
              {n}. {label}
            </li>
          ))}
        </ol>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      {step === 1 ? (
        <form className="kalenda-panel kalenda-stack" onSubmit={saveBrandStep}>
          <h3 className="kalenda-title">Firmenname & Farbe</h3>
          <p className="kalenda-muted">
            Lokal gespeichert bis die Settings-API kommt (Whitelabel #43/#64).
          </p>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="ob-name">
              Anzeigename
            </label>
            <input
              id="ob-name"
              className="kalenda-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="ob-primary">
              Akzentfarbe
            </label>
            <input
              id="ob-primary"
              className="kalenda-input"
              type="color"
              value={primary}
              onChange={(e) => setPrimary(e.target.value)}
            />
          </div>
          <div className="kalenda-row">
            <button type="submit" className="kalenda-btn kalenda-btn-primary">
              Weiter
            </button>
            <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={skip}>
              Später
            </button>
          </div>
        </form>
      ) : null}

      {step === 2 ? (
        <form className="kalenda-panel kalenda-stack" onSubmit={saveTrainerStep}>
          <h3 className="kalenda-title">Erster Trainer</h3>
          <p className="kalenda-muted">
            Wenn schon Trainer existieren, wird dieser Schritt nur bestätigt.
          </p>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="ob-tr-name">
              Name
            </label>
            <input
              id="ob-tr-name"
              className="kalenda-input"
              value={trainerName}
              onChange={(e) => setTrainerName(e.target.value)}
              required
            />
          </div>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="ob-tr-email">
              E-Mail
            </label>
            <input
              id="ob-tr-email"
              type="email"
              className="kalenda-input"
              value={trainerEmail}
              onChange={(e) => setTrainerEmail(e.target.value)}
              required
            />
          </div>
          <div className="kalenda-row">
            <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={busy}>
              {busy ? "…" : "Weiter"}
            </button>
            <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={skip}>
              Später
            </button>
          </div>
        </form>
      ) : null}

      {step === 3 ? (
        <form className="kalenda-panel kalenda-stack" onSubmit={saveEventStep}>
          <h3 className="kalenda-title">Erster Event-Typ</h3>
          <p className="kalenda-muted">Mo–Fr 09–17 als Standard-Fenster — später im Tab verfeinern.</p>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="ob-et-title">
              Titel
            </label>
            <input
              id="ob-et-title"
              className="kalenda-input"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              required
            />
          </div>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="ob-et-dur">
              Dauer (Minuten)
            </label>
            <input
              id="ob-et-dur"
              type="number"
              min={5}
              step={5}
              className="kalenda-input"
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value) || 30)}
            />
          </div>
          <div className="kalenda-row">
            <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={busy}>
              {busy ? "…" : "Weiter"}
            </button>
            <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={skip}>
              Später
            </button>
          </div>
        </form>
      ) : null}

      {step === 4 ? (
        <div className="kalenda-panel kalenda-success kalenda-stack">
          <h3 className="kalenda-title">Buchungslink bereit</h3>
          {createdSlug ? (
            <>
              <p className="kalenda-body">
                <span className="kalenda-token">{bookingPath(createdSlug)}</span>
              </p>
              <div className="kalenda-row">
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-primary"
                  onClick={() => void copyLink()}
                >
                  {copied ? "Kopiert" : "Link kopieren"}
                </button>
                <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={finish}>
                  Fertig
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="kalenda-btn kalenda-btn-primary" onClick={finish}>
              Fertig
            </button>
          )}
          <p className="kalenda-muted">
            Nächste Schritte im Admin: Domain/SMTP, Stripe (#27), Video (#24) — wenn die APIs
            angebunden sind.
          </p>
        </div>
      ) : null}
    </section>
  );
}
