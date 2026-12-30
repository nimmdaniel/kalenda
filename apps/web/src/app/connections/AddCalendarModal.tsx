import { useMemo, useState } from "react";

import {
  isHttpUrl,
  mockDiscoverCalendars,
  nextcloudDavUrl,
  nextcloudUrlPlaceholder,
} from "./caldav";
import { connectCalendarMock, validateAddInput } from "./store";
import {
  PROVIDER_LABELS,
  type CalendarConnection,
  type CalendarProvider,
} from "./types";

type Step = "type" | "auth" | "calendars";

type Props = {
  open: boolean;
  ownerUserId?: string;
  onClose: () => void;
  onAdded: (connection: CalendarConnection) => void;
};


const PROVIDERS: { id: CalendarProvider; blurb: string }[] = [
  { id: "google", blurb: "Google Calendar — OAuth (Platzhalter)." },
  { id: "outlook", blurb: "Microsoft Outlook / 365 — OAuth (Platzhalter)." },
  { id: "nextcloud", blurb: "Nextcloud mit vorausgefüllter CalDAV-URL." },
  { id: "caldav", blurb: "Beliebiger CalDAV-Server." },
];

export function AddCalendarModal({ open, ownerUserId, onClose, onAdded }: Props) {

  const [step, setStep] = useState<Step>("type");
  const [provider, setProvider] = useState<CalendarProvider | null>(null);
  const [serverUrl, setServerUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const discovered = useMemo(() => {
    if (provider !== "nextcloud" && provider !== "caldav") return [];
    return mockDiscoverCalendars(provider, username);
  }, [provider, username]);

  if (!open) return null;

  function reset() {
    setStep("type");
    setProvider(null);
    setServerUrl("");
    setUsername("");
    setPassword("");
    setSelected([]);
    setError(null);
    setBusy(false);
  }

  function close() {
    reset();
    onClose();
  }

  function pickProvider(id: CalendarProvider) {
    setProvider(id);
    setError(null);
    setServerUrl("");
    setStep("auth");
  }

  async function submitOAuthPlaceholder() {
    if (!provider) return;
    setBusy(true);
    setError(null);
    const result = await connectCalendarMock({ provider, ownerUserId });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onAdded(result.connection);
    close();
  }

  function goCalendars() {

    if (!provider) return;
    const url =
      provider === "nextcloud" ? nextcloudDavUrl(serverUrl) : serverUrl.trim();
    const err = validateAddInput({
      provider,
      serverUrl: url,
      username,
      password,
    });
    if (err) {
      setError(err);
      return;
    }
    if (!isHttpUrl(url)) {
      setError("Server-URL muss mit http:// oder https:// beginnen.");
      return;
    }
    setError(null);
    const cals = mockDiscoverCalendars(
      provider === "nextcloud" ? "nextcloud" : "caldav",
      username,
    );
    setSelected(cals.slice(0, 1).map((c) => c.id));
    setStep("calendars");
  }

  async function submitCalDav() {
    if (!provider || (provider !== "nextcloud" && provider !== "caldav")) return;
    if (selected.length === 0) {
      setError("Mindestens einen Kalender auswählen.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await connectCalendarMock({
      provider,
      serverUrl: provider === "nextcloud" ? nextcloudDavUrl(serverUrl) : serverUrl,
      username,
      password,
      selectedCalendars: selected,
      ownerUserId,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onAdded(result.connection);
    close();
  }

  return (
    <div className="kalenda-modal-root" role="presentation">
      <button
        type="button"
        className="kalenda-modal-backdrop"
        aria-label="Dialog schließen"
        onClick={close}
      />
      <div
        className="kalenda-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-cal-title"
      >
        <header className="kalenda-stack-sm">
          <h2 id="add-cal-title" className="kalenda-title">
            Kalender verbinden
          </h2>
          <p className="kalenda-muted">
            {step === "type"
              ? "Typ wählen — OAuth und CalDAV sind vorerst Mock."
              : step === "auth"
                ? provider
                  ? PROVIDER_LABELS[provider]
                  : ""
                : "Kalender aus dem Account auswählen"}
          </p>
        </header>

        {error ? (
          <p className="kalenda-error" role="alert">
            {error}
          </p>
        ) : null}

        {step === "type" ? (
          <ul className="kalenda-stack-sm" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {PROVIDERS.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="kalenda-panel kalenda-conn-pick"
                  onClick={() => pickProvider(p.id)}
                >
                  <span className="kalenda-title">{PROVIDER_LABELS[p.id]}</span>
                  <span className="kalenda-muted">{p.blurb}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {step === "auth" && provider === "google" ? (
          <div className="kalenda-stack">
            <p className="kalenda-body">
              Google OAuth kommt später. Für die UI: Platzhalter verbindet einen Demo-Kalender.
            </p>
            <button
              type="button"
              className="kalenda-btn kalenda-btn-primary"
              disabled={busy}
              onClick={() => void submitOAuthPlaceholder()}
            >
              {busy ? "Verbinde …" : "Connect with Google"}
            </button>
          </div>
        ) : null}

        {step === "auth" && provider === "outlook" ? (
          <div className="kalenda-stack">
            <p className="kalenda-body">
              Microsoft OAuth kommt später. Platzhalter verbindet einen Demo-Kalender.
            </p>
            <button
              type="button"
              className="kalenda-btn kalenda-btn-primary"
              disabled={busy}
              onClick={() => void submitOAuthPlaceholder()}
            >
              {busy ? "Verbinde …" : "Connect with Outlook"}
            </button>
          </div>
        ) : null}

        {step === "auth" && (provider === "nextcloud" || provider === "caldav") ? (
          <form
            className="kalenda-stack"
            onSubmit={(e) => {
              e.preventDefault();
              goCalendars();
            }}
          >
            {provider === "nextcloud" ? (
              <p className="kalenda-body">
                Nextcloud: URL endet typischerweise auf{" "}
                <code className="kalenda-token">/remote.php/dav</code>. Verwende ein{" "}
                <strong>App-Passwort</strong>, nicht dein Hauptpasswort.
              </p>
            ) : (
              <p className="kalenda-body">
                CalDAV-Server-URL, Benutzername und App-Passwort. Kein Hauptpasswort speichern.
              </p>
            )}
            <label className="kalenda-label" htmlFor="cal-url">
              Server-URL
            </label>
            <input
              id="cal-url"
              className="kalenda-input"
              type="url"
              autoComplete="url"
              placeholder={
                provider === "nextcloud"
                  ? nextcloudUrlPlaceholder()
                  : "https://caldav.example.com/"
              }
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              required
            />
            {provider === "nextcloud" && serverUrl.trim() ? (
              <p className="kalenda-muted">
                Wird gespeichert als:{" "}
                <code className="kalenda-token">{nextcloudDavUrl(serverUrl)}</code>
              </p>
            ) : null}
            <label className="kalenda-label" htmlFor="cal-user">
              Benutzername
            </label>
            <input
              id="cal-user"
              className="kalenda-input"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <label className="kalenda-label" htmlFor="cal-pass">
              App-Passwort
            </label>
            <input
              id="cal-pass"
              className="kalenda-input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <p className="kalenda-muted">
              Tipp zum Testen Fehlerfall: Passwort <code className="kalenda-token">fail</code>.
            </p>
            <button type="submit" className="kalenda-btn kalenda-btn-primary">
              Weiter — Kalender wählen
            </button>
          </form>
        ) : null}

        {step === "calendars" && (provider === "nextcloud" || provider === "caldav") ? (
          <div className="kalenda-stack">
            <p className="kalenda-body">
              Mock-Entdeckung — wähle einen oder mehrere Kalender für Konfliktprüfung.
            </p>
            <ul className="kalenda-stack-sm" style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {discovered.map((c) => {
                const checked = selected.includes(c.id);
                return (
                  <li key={c.id}>
                    <label className="kalenda-row" style={{ gap: "0.75rem" }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelected((prev) =>
                            checked ? prev.filter((id) => id !== c.id) : [...prev, c.id],
                          );
                        }}
                      />
                      <span className="kalenda-body">{c.name}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className="kalenda-btn kalenda-btn-primary"
              disabled={busy}
              onClick={() => void submitCalDav()}
            >
              {busy ? "Verbinde …" : "Kalender hinzufügen"}
            </button>
          </div>
        ) : null}

        <footer className="kalenda-row" style={{ justifyContent: "space-between", marginTop: "1rem" }}>
          {step !== "type" ? (
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              disabled={busy}
              onClick={() => {
                setError(null);
                if (step === "calendars") setStep("auth");
                else setStep("type");
              }}
            >
              Zurück
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="kalenda-btn kalenda-btn-secondary"
            disabled={busy}
            onClick={close}
          >
            Abbrechen
          </button>
        </footer>
      </div>
    </div>
  );
}
